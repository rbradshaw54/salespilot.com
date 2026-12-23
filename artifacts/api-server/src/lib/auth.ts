import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

const SESSION_COOKIE = "es_session";
const SECRET = process.env.SESSION_SECRET || "everystone-dev-session-secret-key";

export interface AuthedUser {
  id: number;
  email: string;
  displayName: string;
  role: string;
  title: string | null;
  territory: string | null;
  phone: string | null;
  active: boolean;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(key, "hex"), Buffer.from(derived, "hex"));
}

function signToken(userId: number): string {
  const payload = `${userId}.${Date.now()}`;
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifyToken(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [idStr, ts, sig] = parts;
  const payload = `${idStr}.${ts}`;
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const id = Number(idStr);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function setSessionCookie(res: Response, userId: number): void {
  const token = signToken(userId);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 1000 * 60 * 60 * 24 * 14,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token || typeof token !== "string") {
      res.status(401).json({ error: "Please sign in to access SalesPilot." });
      return;
    }
    const userId = verifyToken(token);
    if (!userId) {
      clearSessionCookie(res);
      res.status(401).json({ error: "Your session has expired. Please sign in again." });
      return;
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user || !user.active) {
      clearSessionCookie(res);
      res.status(401).json({ error: "Account is inactive or not found." });
      return;
    }
    req.user = {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      title: user.title,
      territory: user.territory,
      phone: user.phone,
      active: user.active,
      createdAt: user.createdAt,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Please sign in." });
    return;
  }
  if (req.user.role !== "admin") {
    res.status(403).json({ error: "Admin access is required for this action." });
    return;
  }
  next();
}

export function serializeUser(u: AuthedUser) {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    role: u.role,
    title: u.title,
    territory: u.territory,
    phone: u.phone,
    active: u.active,
    createdAt: u.createdAt.toISOString(),
  };
}
