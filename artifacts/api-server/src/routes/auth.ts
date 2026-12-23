import { Router, type IRouter } from "express";
import { eq, asc, and } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import {
  LoginUserBody,
  UpdateMyProfileBody,
  CreateUserBody,
  UpdateUserParams,
  UpdateUserBody,
} from "@workspace/api-zod";
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  requireAdmin,
  serializeUser,
} from "../lib/auth";
import { DEV_DEFAULT_PASSWORD } from "../lib/seed";

const USER_LIMIT = 10;
const router: IRouter = Router();

router.get("/auth/demo-accounts", async (_req, res, next) => {
  try {
    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.active, true))
      .orderBy(asc(usersTable.id));

    res.json(
      users.map((u) => ({
        email: u.email,
        displayName: u.displayName,
        role: u.role,
        title: u.title || (u.role === "admin" ? "Admin" : "Sales Professional"),
        territory: u.territory || "General",
        passwordHint: DEV_DEFAULT_PASSWORD,
      })),
    );
  } catch (err) {
    next(err);
  }
});

router.get("/auth/me", requireAuth, (req, res) => {
  res.json(serializeUser(req.user!));
});

router.post("/auth/login", async (req, res, next) => {
  try {
    const parsed = LoginUserBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }
    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    if (!user.active) {
      res.status(401).json({ error: "This account has been deactivated by the administrator." });
      return;
    }
    setSessionCookie(res, user.id);
    res.json(
      serializeUser({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        title: user.title,
        territory: user.territory,
        phone: user.phone,
        active: user.active,
        createdAt: user.createdAt,
      }),
    );
  } catch (err) {
    next(err);
  }
});

router.post("/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true, message: "Signed out" });
});

router.patch("/auth/profile", requireAuth, async (req, res, next) => {
  try {
    const parsed = UpdateMyProfileBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid profile fields." });
      return;
    }
    const updates: Record<string, unknown> = {};
    if (parsed.data.displayName !== undefined && parsed.data.displayName.trim()) {
      updates.displayName = parsed.data.displayName.trim();
    }
    if (parsed.data.title !== undefined) updates.title = parsed.data.title.trim() || null;
    if (parsed.data.territory !== undefined) updates.territory = parsed.data.territory.trim() || null;
    if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone.trim() || null;

    const [updated] = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, req.user!.id))
      .returning();

    res.json(serializeUser(updated));
  } catch (err) {
    next(err);
  }
});

router.get("/users", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const users = await db.select().from(usersTable).orderBy(asc(usersTable.id));
    const activeMemberCount = users.filter((u) => u.role === "member" && u.active).length;
    res.json({
      users: users.map(serializeUser),
      activeMemberCount,
      userLimit: USER_LIMIT,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/users", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = CreateUserBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Email, display name, and password are required." });
      return;
    }

    const activeMembers = await db
      .select()
      .from(usersTable)
      .where(and(eq(usersTable.role, "member"), eq(usersTable.active, true)));

    if (activeMembers.length >= USER_LIMIT) {
      res.status(400).json({
        error: `User limit reached (${USER_LIMIT} active sales professionals). Turn off an existing user before adding another.`,
      });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(400).json({ error: "A user with that email already exists." });
      return;
    }

    const [created] = await db
      .insert(usersTable)
      .values({
        email,
        displayName: parsed.data.displayName.trim(),
        passwordHash: hashPassword(parsed.data.password),
        role: "member",
        title: parsed.data.title?.trim() || "Sales Professional",
        territory: parsed.data.territory?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        active: true,
      })
      .returning();

    res.status(201).json(serializeUser(created));
  } catch (err) {
    next(err);
  }
});

router.patch("/users/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const p = UpdateUserParams.safeParse({ id: Number(req.params.id) });
    const parsed = UpdateUserBody.safeParse(req.body);
    if (!p.success || !parsed.success) {
      res.status(400).json({ error: "Invalid user update request." });
      return;
    }
    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, p.data.id)).limit(1);
    if (!target) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    if (parsed.data.email !== undefined) {
      const email = parsed.data.email.trim().toLowerCase();
      const [existing] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1);
      if (existing && existing.id !== target.id) {
        res.status(400).json({ error: "A user with that email already exists." });
        return;
      }
    }
    if (target.role === "admin" && parsed.data.active === false) {
      res.status(400).json({ error: "The admin account cannot be turned off." });
      return;
    }
    if (target.role === "member" && !target.active && parsed.data.active === true) {
      const activeMembers = await db
        .select()
        .from(usersTable)
        .where(and(eq(usersTable.role, "member"), eq(usersTable.active, true)));
      if (activeMembers.length >= USER_LIMIT) {
        res.status(400).json({
          error: `User limit reached (${USER_LIMIT} active sales professionals). Turn off another user first.`,
        });
        return;
      }
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.email !== undefined) updates.email = parsed.data.email.trim().toLowerCase();
    if (parsed.data.displayName !== undefined) updates.displayName = parsed.data.displayName.trim();
    if (parsed.data.title !== undefined) updates.title = parsed.data.title.trim() || null;
    if (parsed.data.territory !== undefined) updates.territory = parsed.data.territory.trim() || null;
    if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone.trim() || null;
    if (parsed.data.password !== undefined) updates.passwordHash = hashPassword(parsed.data.password);
    if (parsed.data.active !== undefined) updates.active = parsed.data.active;

    const [updated] = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, p.data.id))
      .returning();

    res.json(serializeUser(updated));
  } catch (err) {
    next(err);
  }
});

export default router;
