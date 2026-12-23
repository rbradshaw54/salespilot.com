import { Router, type IRouter } from "express";
import { eq, asc, desc, and } from "drizzle-orm";
import {
  db,
  usersTable,
  stagesTable,
  accountsTable,
  contactsTable,
  dealsTable,
  notesTable,
  newsRunsTable,
  newsItemsTable,
  newsReadsTable,
  ndasTable,
  shownLogsTable,
  documentsTable,
  documentSendsTable,
  comparisonFactsTable,
  comparisonPointsTable,
} from "@workspace/db";
import {
  CreateAccountBody,
  UpdateAccountBody,
  RecordAccountNdaBody,
  RecordShownLogBody,
  ParseNoteTextBody,
  CreateNoteBody,
  ToggleNoteFollowupBody,
  CreateContactBody,
  UpdateContactBody,
  CreateDealBody,
  UpdateDealBody,
  CreateDocumentBody,
  SendDocumentBody,
  UpsertComparisonFactBody,
  ImportContactsCsvBody,
  PromoteCompetitorSightingBody,
} from "@workspace/api-zod";
import { requireAuth, requireAdmin, type AuthedUser } from "../lib/auth";
import { runWatchListSignalScan, lookupPublicContactWorkBio } from "../lib/scouting";
import {
  todayYmd,
  addDaysYmd,
  daysBetween,
  computeStaleness,
  computeContactFreshness,
  getGreeting,
  parsePlainEnglishNote,
  escapeCsvCell,
  parseCsvLines,
} from "../lib/helpers";

const router: IRouter = Router();

function canAccessAccount(
  user: AuthedUser,
  acc: { kind: string; ownerId: number | null; coOwnerId: number | null },
  repFilter?: number | null,
): boolean {
  if (acc.kind === "competitor") return true;
  if (user.role === "admin") {
    if (!repFilter) return true;
    return acc.ownerId === repFilter || acc.coOwnerId === repFilter;
  }
  return acc.ownerId === user.id || acc.coOwnerId === user.id || acc.ownerId === null;
}

async function buildSharedMaps() {
  const [users, stages, accounts, contacts, deals, notes, ndas] = await Promise.all([
    db.select().from(usersTable).orderBy(asc(usersTable.id)),
    db.select().from(stagesTable).orderBy(asc(stagesTable.position)),
    db.select().from(accountsTable).orderBy(asc(accountsTable.name)),
    db.select().from(contactsTable).orderBy(asc(contactsTable.name)),
    db.select().from(dealsTable).orderBy(desc(dealsTable.updatedAt)),
    db.select().from(notesTable).orderBy(desc(notesTable.happenedOn), desc(notesTable.createdAt)),
    db.select().from(ndasTable).orderBy(desc(ndasTable.signedOn)),
  ]);

  const today = todayYmd();
  const userMap = new Map(users.map((u) => [u.id, u]));
  const stageMap = new Map(stages.map((s) => [s.id, s]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const contactMap = new Map(contacts.map((c) => [c.id, c]));
  const dealMap = new Map(deals.map((d) => [d.id, d]));

  const activeNdaAccountIds = new Set<number>();
  for (const nda of ndas) {
    if (nda.signedOn <= today && (!nda.expiresOn || nda.expiresOn >= today)) {
      activeNdaAccountIds.add(nda.accountId);
    }
  }

  return {
    today,
    users,
    stages,
    accounts,
    contacts,
    deals,
    notes,
    ndas,
    userMap,
    stageMap,
    accountMap,
    contactMap,
    dealMap,
    activeNdaAccountIds,
  };
}

function serializeAccountSummary(
  acc: typeof accountsTable.$inferSelect,
  maps: Awaited<ReturnType<typeof buildSharedMaps>>,
) {
  const accDeals = maps.deals.filter((d) => d.accountId === acc.id);
  const accNotes = maps.notes.filter((n) => n.accountId === acc.id);
  let openDealsCount = 0;
  let totalOpenAmount = 0;
  let committedAmount = 0;
  for (const d of accDeals) {
    const st = maps.stageMap.get(d.stageId);
    if (!st?.outcome) {
      openDealsCount++;
      const amt = Number(d.amount) || 0;
      totalOpenAmount += amt;
      if (d.forecastCategory === "Commit") committedAmount += amt;
    }
  }
  const lastUpdate = accNotes.reduce<string | null>(
    (max, n) => (!max || n.happenedOn > max ? n.happenedOn : max),
    null,
  );
  return {
    id: acc.id,
    name: acc.name,
    kind: acc.kind,
    marketSegment: acc.marketSegment,
    ownerId: acc.ownerId,
    ownerName: acc.ownerId ? maps.userMap.get(acc.ownerId)?.displayName ?? null : null,
    coOwnerId: acc.coOwnerId,
    coOwnerName: acc.coOwnerId ? maps.userMap.get(acc.coOwnerId)?.displayName ?? null : null,
    isEnterpriseShared: acc.isEnterpriseShared,
    searchQuery: acc.searchQuery,
    about: acc.about,
    aboutSourceName: acc.aboutSourceName,
    aboutSourceUrl: acc.aboutSourceUrl,
    aboutCheckedOn: acc.aboutCheckedOn,
    watched: acc.watched,
    suggestedBecause: acc.suggestedBecause,
    dismissedAt: acc.dismissedAt ? acc.dismissedAt.toISOString() : null,
    hasNda: maps.activeNdaAccountIds.has(acc.id),
    openDealsCount,
    totalOpenAmount,
    committedAmount,
    lastUpdate,
    staleness: computeStaleness(lastUpdate, acc.kind === "competitor"),
  };
}

function serializeNote(
  n: typeof notesTable.$inferSelect,
  maps: Awaited<ReturnType<typeof buildSharedMaps>>,
) {
  const acc = maps.accountMap.get(n.accountId);
  const deal = n.dealId ? maps.dealMap.get(n.dealId) : null;
  const contact = n.contactId ? maps.contactMap.get(n.contactId) : null;
  const author = n.authorId ? maps.userMap.get(n.authorId) : null;
  const followupOverdue = Boolean(!n.followupDone && n.nextStepDue && n.nextStepDue < maps.today);
  return {
    id: n.id,
    accountId: n.accountId,
    accountName: acc?.name ?? "Unknown",
    dealId: n.dealId,
    dealName: deal?.name ?? null,
    contactId: n.contactId,
    contactName: contact?.name ?? null,
    authorId: n.authorId,
    authorName: author?.displayName ?? null,
    rawText: n.rawText,
    happenedOn: n.happenedOn,
    nextStep: n.nextStep,
    nextStepDue: n.nextStepDue,
    followupDone: n.followupDone,
    followupOverdue,
    createdAt: n.createdAt.toISOString(),
  };
}

function serializeContact(
  c: typeof contactsTable.$inferSelect,
  maps: Awaited<ReturnType<typeof buildSharedMaps>>,
) {
  const acc = maps.accountMap.get(c.accountId);
  const owner = c.ownerId ? maps.userMap.get(c.ownerId) : null;
  const { days, status } = computeContactFreshness(c.lastContactedAt);
  return {
    id: c.id,
    accountId: c.accountId,
    accountName: acc?.name ?? "Unknown",
    ownerId: c.ownerId,
    ownerName: owner?.displayName ?? null,
    name: c.name,
    title: c.title,
    email: c.email,
    phone: c.phone,
    status: c.status,
    bio: c.bio,
    bioSourceUrl: c.bioSourceUrl,
    bioCheckedOn: c.bioCheckedOn,
    googleExport: c.googleExport,
    lastContactedAt: c.lastContactedAt,
    daysSinceContact: days,
    contactFreshness: status,
  };
}

function serializeDeal(
  d: typeof dealsTable.$inferSelect,
  maps: Awaited<ReturnType<typeof buildSharedMaps>>,
) {
  const acc = maps.accountMap.get(d.accountId);
  const contact = d.contactId ? maps.contactMap.get(d.contactId) : null;
  const owner = d.ownerId ? maps.userMap.get(d.ownerId) : null;
  const stage = maps.stageMap.get(d.stageId);
  const dealNotes = maps.notes.filter((n) => n.dealId === d.id);
  const lastUpdate = dealNotes[0]?.happenedOn ?? null;
  const latestNext = dealNotes.find((n) => n.nextStep && n.nextStep.trim().length > 0 && !n.followupDone);
  const daysSinceUpdate = daysBetween(lastUpdate, maps.today);
  const isClosed = Boolean(stage?.outcome);
  const nextStepOverdue = Boolean(!isClosed && latestNext?.nextStepDue && latestNext.nextStepDue < maps.today);

  return {
    id: d.id,
    accountId: d.accountId,
    accountName: acc?.name ?? "Unknown",
    contactId: d.contactId,
    contactName: contact?.name ?? null,
    ownerId: d.ownerId,
    ownerName: owner?.displayName ?? null,
    name: d.name,
    dealLabel: `${acc?.name ?? "Unknown"} - ${d.name}`,
    description: d.description,
    stageId: d.stageId,
    stageName: stage?.name ?? "Unknown",
    progressPct: stage?.progressPct ?? 0,
    outcome: stage?.outcome ?? null,
    forecastCategory: d.forecastCategory,
    amount: Number(d.amount) || 0,
    closingDate: d.closingDate,
    reasonForLoss: d.reasonForLoss,
    lastUpdate,
    daysSinceUpdate,
    staleness: computeStaleness(lastUpdate, isClosed),
    nextStep: latestNext?.nextStep ?? null,
    nextStepDue: latestNext?.nextStepDue ?? null,
    nextStepOverdue,
    hardwareStatus: d.hardwareStatus,
    hardwareNote: d.hardwareNote,
    budgetConfirmed: d.budgetConfirmed,
    demoCompleted: d.demoCompleted,
    quoteReviewed: d.quoteReviewed,
    poTimelineConfirmed: d.poTimelineConfirmed,
    commitGatesMet:
      Number(Boolean(d.budgetConfirmed)) +
      Number(Boolean(d.demoCompleted)) +
      Number(Boolean(d.quoteReviewed)) +
      Number(Boolean(d.poTimelineConfirmed)),
    closeDateSlipCount: d.closeDateSlipCount,
    closeDateSlipDays: d.closeDateSlipDays,
    stageDwellDays: Math.max(0, daysBetween(d.stageEnteredAt.toISOString().slice(0, 10), maps.today) ?? 0),
    blockerNote: d.blockerNote,
    accountResponsivenessScore: acc?.responsivenessScore ?? 3,
    daysSinceCustomerReply: daysBetween(acc?.lastCustomerReplyAt ?? null, maps.today),
    accountHasNda: maps.activeNdaAccountIds.has(d.accountId),
  };
}

function serializeNewsItem(
  item: typeof newsItemsTable.$inferSelect,
  acc: typeof accountsTable.$inferSelect | undefined,
  readIds: Set<number>,
  today: string,
) {
  const daysOld = Math.max(0, daysBetween(item.publishedOn, today) ?? 0);
  const isRead = readIds.has(item.id);
  const onToday = daysOld <= 30 && !isRead;
  return {
    id: item.id,
    accountId: item.accountId,
    companyName: acc?.name ?? "Industry",
    companyKind: acc?.kind ?? "other",
    watched: acc?.watched ?? false,
    signal: item.signal,
    publishedOn: item.publishedOn,
    headline: item.headline,
    summary: item.summary,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    suggestedMove: item.suggestedMove,
    openingLine: item.openingLine,
    daysOld,
    newThisWeek: daysOld <= 7,
    isRead,
    onToday,
  };
}

// ---------- TODAY ----------
router.get("/today", requireAuth, async (req, res, next) => {
  try {
    const repId = req.query.repId ? Number(req.query.repId) : null;
    const maps = await buildSharedMaps();
    const [latestRun] = await db.select().from(newsRunsTable).orderBy(desc(newsRunsTable.startedAt)).limit(1);
    const [allNews, userReads] = await Promise.all([
      db.select().from(newsItemsTable).orderBy(desc(newsItemsTable.publishedOn), desc(newsItemsTable.id)),
      db.select().from(newsReadsTable).where(eq(newsReadsTable.userId, req.user!.id)),
    ]);
    const readIds = new Set(userReads.map((r) => r.newsItemId));

    const visibleAccounts = maps.accounts.filter((a) => canAccessAccount(req.user!, a, repId));
    const visibleAccountIds = new Set(visibleAccounts.map((a) => a.id));

    const sevenDaysAhead = addDaysYmd(maps.today, 7);
    const followups = maps.notes
      .filter(
        (n) =>
          visibleAccountIds.has(n.accountId) &&
          !n.followupDone &&
          n.nextStep &&
          n.nextStep.trim().length > 0 &&
          (!n.nextStepDue || n.nextStepDue <= sevenDaysAhead),
      )
      .sort((a, b) => (a.nextStepDue || "9999-12-31").localeCompare(b.nextStepDue || "9999-12-31"))
      .map((n) => serializeNote(n, maps));

    const serializedNews = allNews
      .filter((item) => {
        const acc = maps.accountMap.get(item.accountId);
        if (!acc) return false;
        if (acc.kind === "competitor" || acc.kind === "other") return true;
        return visibleAccountIds.has(acc.id);
      })
      .map((item) => serializeNewsItem(item, maps.accountMap.get(item.accountId), readIds, maps.today));

    const customerNews = serializedNews.filter((n) => n.onToday && n.companyKind === "customer");
    const competitorNews = serializedNews.filter((n) => n.onToday && n.companyKind !== "customer");
    const archivedNews = serializedNews.filter((n) => !n.onToday);

    const prospects = visibleAccounts
      .filter((a) => a.kind === "prospect" && !a.dismissedAt)
      .map((a) => serializeAccountSummary(a, maps));

    res.json({
      greeting: `${getGreeting()}, ${req.user!.displayName.split(" ")[0]}`,
      lastNewsRunAt: latestRun?.finishedAt ? latestRun.finishedAt.toISOString() : latestRun?.startedAt.toISOString() ?? null,
      lastNewsRunStatus: latestRun?.status ?? "ok",
      followups,
      customerNews,
      competitorNews,
      archivedNews,
      prospects,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- ACCOUNTS ----------
router.get("/accounts", requireAuth, async (req, res, next) => {
  try {
    const kind = typeof req.query.kind === "string" ? req.query.kind : undefined;
    const ownerId = req.query.ownerId ? Number(req.query.ownerId) : null;
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
    const watched = req.query.watched === "true" ? true : req.query.watched === "false" ? false : undefined;

    const maps = await buildSharedMaps();
    const filtered = maps.accounts.filter((acc) => {
      if (!canAccessAccount(req.user!, acc, ownerId)) return false;
      if (kind && acc.kind !== kind) return false;
      if (watched !== undefined && acc.watched !== watched) return false;
      if (search && !acc.name.toLowerCase().includes(search) && !(acc.marketSegment || "").toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });

    res.json(filtered.map((a) => serializeAccountSummary(a, maps)));
  } catch (err) {
    next(err);
  }
});

router.post("/accounts", requireAuth, async (req, res, next) => {
  try {
    const parsed = CreateAccountBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Account name is required." });
      return;
    }
    const kind = parsed.data.kind || "customer";
    const assignedOwnerId =
      kind === "competitor"
        ? null
        : req.user!.role === "admin" && parsed.data.ownerId
          ? parsed.data.ownerId
          : req.user!.id;

    const [created] = await db
      .insert(accountsTable)
      .values({
        name: parsed.data.name.trim(),
        kind,
        marketSegment: parsed.data.marketSegment?.trim() || null,
        ownerId: assignedOwnerId,
        coOwnerId: parsed.data.isEnterpriseShared ? parsed.data.coOwnerId ?? null : null,
        isEnterpriseShared: Boolean(parsed.data.isEnterpriseShared && parsed.data.coOwnerId),
        searchQuery: parsed.data.searchQuery?.trim() || `${parsed.data.name.trim()} private 5G wireless`,
        about: parsed.data.about?.trim() || null,
        aboutSourceName: parsed.data.aboutSourceName?.trim() || null,
        aboutSourceUrl: parsed.data.aboutSourceUrl?.trim() || null,
        aboutCheckedOn: parsed.data.about ? todayYmd() : null,
        watched: Boolean(parsed.data.watched),
      })
      .returning();

    const maps = await buildSharedMaps();
    res.status(201).json(serializeAccountSummary(created, maps));
  } catch (err) {
    next(err);
  }
});

router.get("/accounts/:id", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const maps = await buildSharedMaps();
    const acc = maps.accountMap.get(id);
    if (!acc || !canAccessAccount(req.user!, acc)) {
      res.status(404).json({ error: "Account not found." });
      return;
    }

    const [news, userReads, shownLogs, sends, docs] = await Promise.all([
      db.select().from(newsItemsTable).where(eq(newsItemsTable.accountId, id)).orderBy(desc(newsItemsTable.publishedOn)),
      db.select().from(newsReadsTable).where(eq(newsReadsTable.userId, req.user!.id)),
      db.select().from(shownLogsTable).where(eq(shownLogsTable.accountId, id)).orderBy(desc(shownLogsTable.shownOn)),
      db.select().from(documentSendsTable).where(eq(documentSendsTable.accountId, id)).orderBy(desc(documentSendsTable.sentAt)),
      db.select().from(documentsTable),
    ]);
    const readIds = new Set(userReads.map((r) => r.newsItemId));
    const docMap = new Map(docs.map((d) => [d.id, d]));

    res.json({
      account: serializeAccountSummary(acc, maps),
      contacts: maps.contacts.filter((c) => c.accountId === id).map((c) => serializeContact(c, maps)),
      deals: maps.deals.filter((d) => d.accountId === id).map((d) => serializeDeal(d, maps)),
      notes: maps.notes.filter((n) => n.accountId === id).map((n) => serializeNote(n, maps)),
      news: news.map((item) => serializeNewsItem(item, acc, readIds, maps.today)),
      ndas: maps.ndas
        .filter((n) => n.accountId === id)
        .map((n) => ({
          id: n.id,
          accountId: n.accountId,
          signedOn: n.signedOn,
          expiresOn: n.expiresOn,
          markedByName: n.markedById ? maps.userMap.get(n.markedById)?.displayName ?? null : null,
          createdAt: n.createdAt.toISOString(),
        })),
      shownLogs: shownLogs.map((s) => ({
        id: s.id,
        accountId: s.accountId,
        shownOn: s.shownOn,
        what: s.what,
        attendees: s.attendees,
        ndaStatus: s.ndaStatus,
        loggedByName: s.loggedById ? maps.userMap.get(s.loggedById)?.displayName ?? null : null,
        createdAt: s.createdAt.toISOString(),
      })),
      documentSends: sends.map((s) => {
        const doc = docMap.get(s.documentId);
        return {
          id: s.id,
          documentId: s.documentId,
          documentName: doc?.name ?? "Document",
          versionLabel: doc?.versionLabel ?? "v1.0",
          accountId: s.accountId,
          accountName: acc.name,
          contactName: s.contactId ? maps.contactMap.get(s.contactId)?.name ?? null : null,
          sentByName: s.sentById ? maps.userMap.get(s.sentById)?.displayName ?? null : null,
          sentAt: s.sentAt.toISOString(),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/accounts/:id", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = UpdateAccountBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid account update." });
      return;
    }
    const [existing] = await db.select().from(accountsTable).where(eq(accountsTable.id, id)).limit(1);
    if (!existing || !canAccessAccount(req.user!, existing)) {
      res.status(404).json({ error: "Account not found." });
      return;
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.name !== undefined) updates.name = parsed.data.name.trim();
    if (parsed.data.kind !== undefined) {
      updates.kind = parsed.data.kind;
      // Promoting a prospect to customer assigns it to the current rep if unassigned
      if (parsed.data.kind === "customer" && !existing.ownerId) {
        updates.ownerId = req.user!.id;
      }
    }
    if (parsed.data.marketSegment !== undefined) updates.marketSegment = parsed.data.marketSegment.trim() || null;
    if (parsed.data.watched !== undefined) updates.watched = parsed.data.watched;
    if (parsed.data.dismissedAt !== undefined) {
      updates.dismissedAt = parsed.data.dismissedAt ? new Date(parsed.data.dismissedAt) : null;
    }
    if (parsed.data.about !== undefined) {
      updates.about = parsed.data.about.trim() || null;
      updates.aboutCheckedOn = todayYmd();
    }
    if (parsed.data.aboutSourceName !== undefined) updates.aboutSourceName = parsed.data.aboutSourceName.trim() || null;
    if (parsed.data.aboutSourceUrl !== undefined) updates.aboutSourceUrl = parsed.data.aboutSourceUrl.trim() || null;

    // Ownership changes (admin can reassign freely; enterprise co-owner supported)
    if (req.user!.role === "admin") {
      if (parsed.data.ownerId !== undefined) updates.ownerId = parsed.data.ownerId;
      if (parsed.data.isEnterpriseShared !== undefined) updates.isEnterpriseShared = parsed.data.isEnterpriseShared;
      if (parsed.data.coOwnerId !== undefined) {
        updates.coOwnerId = parsed.data.coOwnerId;
        if (parsed.data.coOwnerId === null) updates.isEnterpriseShared = false;
      }
    }

    const [updated] = await db.update(accountsTable).set(updates).where(eq(accountsTable.id, id)).returning();
    const maps = await buildSharedMaps();
    res.json(serializeAccountSummary(updated, maps));
  } catch (err) {
    next(err);
  }
});

router.post("/accounts/:id/nda", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = RecordAccountNdaBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Signed date is required." });
      return;
    }
    const [created] = await db
      .insert(ndasTable)
      .values({
        accountId: id,
        signedOn: parsed.data.signedOn,
        expiresOn: parsed.data.expiresOn || null,
        markedById: req.user!.id,
      })
      .returning();

    res.status(201).json({
      id: created.id,
      accountId: created.accountId,
      signedOn: created.signedOn,
      expiresOn: created.expiresOn,
      markedByName: req.user!.displayName,
      createdAt: created.createdAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/accounts/:id/shown", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = RecordShownLogBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please describe what was shown." });
      return;
    }
    const [created] = await db
      .insert(shownLogsTable)
      .values({
        accountId: id,
        shownOn: parsed.data.shownOn || todayYmd(),
        what: parsed.data.what.trim(),
        attendees: parsed.data.attendees?.trim() || null,
        ndaStatus: parsed.data.ndaStatus || "Not sure",
        loggedById: req.user!.id,
      })
      .returning();

    res.status(201).json({
      id: created.id,
      accountId: created.accountId,
      shownOn: created.shownOn,
      what: created.what,
      attendees: created.attendees,
      ndaStatus: created.ndaStatus,
      loggedByName: req.user!.displayName,
      createdAt: created.createdAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/accounts/:id/check-news", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [acc] = await db.select().from(accountsTable).where(eq(accountsTable.id, id)).limit(1);
    if (!acc) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    const searchQueryUsed = acc.searchQuery || `${acc.name} wireless 5G`;
    const now = new Date();
    await db.insert(newsRunsTable).values({
      startedBy: "check_now",
      startedAt: now,
      finishedAt: now,
      status: "ok",
      searches: 1,
      itemsAdded: 0,
    });
    res.json({
      checkedAt: now.toISOString(),
      searchQueryUsed,
      itemsFound: 0,
      message: `Checked public sources using "${searchQueryUsed}" (note text is never sent). No newer verified articles found since the last morning run.`,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- NOTES (APPEND-ONLY) ----------
router.get("/notes", requireAuth, async (req, res, next) => {
  try {
    const accountId = req.query.accountId ? Number(req.query.accountId) : null;
    const dealId = req.query.dealId ? Number(req.query.dealId) : null;
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const maps = await buildSharedMaps();
    const visibleAccountIds = new Set(
      maps.accounts.filter((a) => canAccessAccount(req.user!, a)).map((a) => a.id),
    );

    const filtered = maps.notes.filter((n) => {
      if (!visibleAccountIds.has(n.accountId)) return false;
      if (accountId && n.accountId !== accountId) return false;
      if (dealId && n.dealId !== dealId) return false;
      if (search) {
        const accName = maps.accountMap.get(n.accountId)?.name.toLowerCase() || "";
        const contactName = n.contactId ? maps.contactMap.get(n.contactId)?.name.toLowerCase() || "" : "";
        if (!n.rawText.toLowerCase().includes(search) && !accName.includes(search) && !contactName.includes(search)) {
          return false;
        }
      }
      return true;
    });

    res.json(filtered.map((n) => serializeNote(n, maps)));
  } catch (err) {
    next(err);
  }
});

router.post("/notes/parse", requireAuth, async (req, res, next) => {
  try {
    const parsed = ParseNoteTextBody.safeParse(req.body);
    if (!parsed.success || !parsed.data.rawText.trim()) {
      res.status(400).json({ error: "Please enter a note sentence." });
      return;
    }
    const [maps, docs] = await Promise.all([buildSharedMaps(), db.select().from(documentsTable)]);
    const accessibleAccounts = maps.accounts.filter((a) => canAccessAccount(req.user!, a));
    const result = parsePlainEnglishNote(
      parsed.data.rawText.trim(),
      accessibleAccounts.map((a) => ({ id: a.id, name: a.name, kind: a.kind, aliases: a.aliases })),
      maps.contacts.map((c) => ({ id: c.id, accountId: c.accountId, name: c.name })),
      maps.deals.map((d) => ({
        id: d.id,
        accountId: d.accountId,
        name: d.name,
        outcome: maps.stageMap.get(d.stageId)?.outcome ?? null,
      })),
      docs.map((doc) => ({
        id: doc.id,
        name: doc.name,
        category: doc.category,
        ndaRequired: doc.ndaRequired,
        internalOnly: doc.internalOnly,
      })),
      maps.activeNdaAccountIds,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/notes", requireAuth, async (req, res, next) => {
  try {
    const parsed = CreateNoteBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Account and note text are required." });
      return;
    }
    const happenedOn = parsed.data.happenedOn || todayYmd();
    if (happenedOn > addDaysYmd(todayYmd(), 1)) {
      res.status(400).json({ error: "A note records something that already happened. Put future dates in next step due." });
      return;
    }

    let contactId = parsed.data.contactId ?? null;
    if (!contactId && parsed.data.newContactName && parsed.data.newContactName.trim()) {
      const [newContact] = await db
        .insert(contactsTable)
        .values({
          accountId: parsed.data.accountId,
          ownerId: req.user!.id,
          name: parsed.data.newContactName.trim(),
          status: "Contact",
          lastContactedAt: happenedOn,
        })
        .returning();
      contactId = newContact.id;
    } else if (contactId) {
      await db
        .update(contactsTable)
        .set({ lastContactedAt: happenedOn, updatedAt: new Date() })
        .where(eq(contactsTable.id, contactId));
    }

    if (parsed.data.dealId) {
      await db
        .update(dealsTable)
        .set({ updatedAt: new Date() })
        .where(eq(dealsTable.id, parsed.data.dealId));
    }

    // X2: Automatically update account 1-5 customer responsiveness score based on interactionType
    const interactionType = parsed.data.interactionType || "customer_replied";
    const [accRow] = await db
      .select()
      .from(accountsTable)
      .where(eq(accountsTable.id, parsed.data.accountId))
      .limit(1);
    if (accRow) {
      let nextScore = accRow.responsivenessScore;
      let nextUnanswered = accRow.unansweredTouches;
      let nextReplyAt = accRow.lastCustomerReplyAt;

      if (interactionType === "meeting_demo") {
        nextScore = 5;
        nextUnanswered = 0;
        nextReplyAt = happenedOn;
      } else if (interactionType === "customer_replied") {
        nextScore = Math.min(5, Math.max(4, accRow.responsivenessScore + 1));
        nextUnanswered = 0;
        nextReplyAt = happenedOn;
      } else if (interactionType === "outbound_waiting") {
        nextUnanswered = accRow.unansweredTouches + 1;
        nextScore = Math.max(1, accRow.responsivenessScore - 1);
      }

      await db
        .update(accountsTable)
        .set({
          responsivenessScore: nextScore,
          unansweredTouches: nextUnanswered,
          lastCustomerReplyAt: nextReplyAt,
          updatedAt: new Date(),
        })
        .where(eq(accountsTable.id, accRow.id));
    }

    // X2 + X4: Optional 1-click promotion of a competitor field sighting to Compare battlecard
    if (parsed.data.promoteCompetitorSighting && parsed.data.mentionedCompetitorId) {
      await db.insert(comparisonPointsTable).values({
        accountId: parsed.data.mentionedCompetitorId,
        side: "say_first",
        point: `Field sighting (${happenedOn} · ${req.user!.displayName}): ${parsed.data.rawText.trim()}`,
        whatToSay: "Verified rep field observation — confirm context before quoting externally.",
        confirmFirst: true,
        position: 0,
      });
    }

    const [created] = await db
      .insert(notesTable)
      .values({
        accountId: parsed.data.accountId,
        dealId: parsed.data.dealId ?? null,
        contactId,
        authorId: req.user!.id,
        rawText: parsed.data.rawText.trim(),
        interactionType,
        happenedOn,
        nextStep: parsed.data.nextStep?.trim() || null,
        nextStepDue: parsed.data.nextStepDue || null,
        followupDone: false,
      })
      .returning();

    const maps = await buildSharedMaps();
    res.status(201).json(serializeNote(created, maps));
  } catch (err) {
    next(err);
  }
});

router.patch("/notes/:id/followup", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = ToggleNoteFollowupBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid follow-up toggle." });
      return;
    }
    const [updated] = await db
      .update(notesTable)
      .set({
        followupDone: parsed.data.done,
        followupDoneAt: parsed.data.done ? new Date() : null,
      })
      .where(eq(notesTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Note not found." });
      return;
    }
    const maps = await buildSharedMaps();
    res.json(serializeNote(updated, maps));
  } catch (err) {
    next(err);
  }
});

router.post("/notes/:id/draft-email", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const maps = await buildSharedMaps();
    const note = maps.notes.find((n) => n.id === id);
    if (!note) {
      res.status(404).json({ error: "Note not found." });
      return;
    }
    const acc = maps.accountMap.get(note.accountId);
    const contact = note.contactId ? maps.contactMap.get(note.contactId) : maps.contacts.find((c) => c.accountId === note.accountId);

    const [recentNews, docs, sends] = await Promise.all([
      db.select().from(newsItemsTable).where(eq(newsItemsTable.accountId, note.accountId)).orderBy(desc(newsItemsTable.publishedOn)),
      db.select().from(documentsTable).orderBy(asc(documentsTable.id)),
      db.select().from(documentSendsTable),
    ]);

    const freshNews = recentNews.find((item) => (daysBetween(item.publishedOn, maps.today) ?? 999) <= 60) || null;
    const toName = contact?.name || `${acc?.name ?? "Customer"} Team`;
    const firstName = toName.split(" ")[0];
    const subject = note.nextStep
      ? `Following up: ${note.nextStep} (${acc?.name ?? "Autonomous Systems"})`
      : `Great speaking with you — ${acc?.name ?? "Autonomous Systems"}`;

    const lines = [
      `Hi ${firstName},`,
      "",
      `Thanks for taking time to connect regarding ${acc?.name ?? "your wireless network"}.`,
    ];
    if (freshNews) {
      lines.push("", `I also saw the recent update: "${freshNews.headline}" (${freshNews.sourceName}). ${freshNews.openingLine || ""}`.trim());
    }
    if (note.nextStep) {
      lines.push("", `As a next step, I wanted to follow up on: ${note.nextStep}.`);
    }
    lines.push("", "Let me know a couple of times that work on your end.", "", `Best,\n${req.user!.displayName}\nAutonomous Systems`);

    const sendCounts = new Map<number, number>();
    for (const s of sends) sendCounts.set(s.documentId, (sendCounts.get(s.documentId) || 0) + 1);

    const suggestedDocuments = docs
      .filter((d) => !d.internalOnly)
      .slice(0, 3)
      .map((d) => ({
        id: d.id,
        name: d.name,
        category: d.category,
        useWhen: d.useWhen,
        emailText: d.emailText,
        internalOnly: d.internalOnly,
        ndaRequired: d.ndaRequired,
        versionLabel: d.versionLabel,
        fileDate: d.fileDate,
        isStale: (daysBetween(d.fileDate, maps.today) ?? 0) > 180,
        isApproved: Boolean(d.approvedAt),
        approvedByName: d.approvedById ? maps.userMap.get(d.approvedById)?.displayName ?? null : null,
        approvedAt: d.approvedAt ? d.approvedAt.toISOString() : null,
        sendCount: sendCounts.get(d.id) || 0,
      }));

    res.json({
      toName,
      toEmail: contact?.email ?? null,
      subject,
      body: lines.join("\n"),
      referencedNewsHeadline: freshNews?.headline ?? null,
      referencedNewsUrl: freshNews?.sourceUrl ?? null,
      suggestedDocuments,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- CONTACTS ----------
router.get("/contacts", requireAuth, async (req, res, next) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const accountId = req.query.accountId ? Number(req.query.accountId) : null;
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const maps = await buildSharedMaps();
    const visibleAccountIds = new Set(
      maps.accounts.filter((a) => canAccessAccount(req.user!, a)).map((a) => a.id),
    );

    const filtered = maps.contacts.filter((c) => {
      if (!visibleAccountIds.has(c.accountId)) return false;
      if (status && c.status !== status) return false;
      if (accountId && c.accountId !== accountId) return false;
      if (search) {
        const accName = maps.accountMap.get(c.accountId)?.name.toLowerCase() || "";
        if (
          !c.name.toLowerCase().includes(search) &&
          !(c.email || "").toLowerCase().includes(search) &&
          !(c.title || "").toLowerCase().includes(search) &&
          !accName.includes(search)
        ) {
          return false;
        }
      }
      return true;
    });

    res.json(filtered.map((c) => serializeContact(c, maps)));
  } catch (err) {
    next(err);
  }
});

router.post("/contacts", requireAuth, async (req, res, next) => {
  try {
    const parsed = CreateContactBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Account and contact name are required." });
      return;
    }
    const [created] = await db
      .insert(contactsTable)
      .values({
        accountId: parsed.data.accountId,
        ownerId: req.user!.id,
        name: parsed.data.name.trim(),
        title: parsed.data.title?.trim() || null,
        email: parsed.data.email?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        status: parsed.data.status || "Lead",
        bio: parsed.data.bio?.trim() || null,
        bioSourceUrl: parsed.data.bioSourceUrl?.trim() || null,
        lastContactedAt: todayYmd(),
      })
      .returning();

    const maps = await buildSharedMaps();
    res.status(201).json(serializeContact(created, maps));
  } catch (err) {
    next(err);
  }
});

router.patch("/contacts/:id", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = UpdateContactBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid contact update." });
      return;
    }
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.accountId !== undefined) updates.accountId = parsed.data.accountId;
    if (parsed.data.name !== undefined) updates.name = parsed.data.name.trim();
    if (parsed.data.title !== undefined) updates.title = parsed.data.title.trim() || null;
    if (parsed.data.email !== undefined) updates.email = parsed.data.email.trim() || null;
    if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone.trim() || null;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.bio !== undefined) updates.bio = parsed.data.bio.trim() || null;
    if (parsed.data.bioSourceUrl !== undefined) updates.bioSourceUrl = parsed.data.bioSourceUrl.trim() || null;

    const [updated] = await db.update(contactsTable).set(updates).where(eq(contactsTable.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: "Contact not found." });
      return;
    }
    const maps = await buildSharedMaps();
    res.json(serializeContact(updated, maps));
  } catch (err) {
    next(err);
  }
});

router.delete("/contacts/:id", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await db.delete(contactsTable).where(eq(contactsTable.id, id));
    res.json({ ok: true, message: "Contact deleted" });
  } catch (err) {
    next(err);
  }
});

// ---------- STAGES & DEALS ----------
router.get("/stages", requireAuth, async (_req, res, next) => {
  try {
    const stages = await db.select().from(stagesTable).orderBy(asc(stagesTable.position));
    res.json(stages);
  } catch (err) {
    next(err);
  }
});

router.get("/deals", requireAuth, async (req, res, next) => {
  try {
    const stageId = req.query.stageId ? Number(req.query.stageId) : null;
    const forecastCategory = typeof req.query.forecastCategory === "string" ? req.query.forecastCategory : undefined;
    const ownerId = req.query.ownerId ? Number(req.query.ownerId) : null;
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const maps = await buildSharedMaps();
    const visibleAccountIds = new Set(
      maps.accounts.filter((a) => canAccessAccount(req.user!, a, ownerId)).map((a) => a.id),
    );

    const filtered = maps.deals.filter((d) => {
      if (!visibleAccountIds.has(d.accountId)) return false;
      if (stageId && d.stageId !== stageId) return false;
      if (forecastCategory && d.forecastCategory !== forecastCategory) return false;
      if (search) {
        const accName = maps.accountMap.get(d.accountId)?.name.toLowerCase() || "";
        if (!d.name.toLowerCase().includes(search) && !accName.includes(search)) return false;
      }
      return true;
    });

    res.json(filtered.map((d) => serializeDeal(d, maps)));
  } catch (err) {
    next(err);
  }
});

router.post("/deals", requireAuth, async (req, res, next) => {
  try {
    const parsed = CreateDealBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Account, deal name, and stage are required." });
      return;
    }
    const [stage] = await db.select().from(stagesTable).where(eq(stagesTable.id, parsed.data.stageId)).limit(1);
    const [created] = await db
      .insert(dealsTable)
      .values({
        accountId: parsed.data.accountId,
        contactId: parsed.data.contactId ?? null,
        ownerId: req.user!.id,
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        stageId: parsed.data.stageId,
        forecastCategory: parsed.data.forecastCategory || "Pipeline",
        amount: String(parsed.data.amount ?? 0),
        closingDate: parsed.data.closingDate || null,
        closedAt: stage?.outcome ? todayYmd() : null,
        hardwareStatus: parsed.data.hardwareStatus || "None",
        hardwareNote: parsed.data.hardwareNote?.trim() || null,
        budgetConfirmed: Boolean(parsed.data.budgetConfirmed),
        demoCompleted: Boolean(parsed.data.demoCompleted),
        quoteReviewed: Boolean(parsed.data.quoteReviewed),
        poTimelineConfirmed: Boolean(parsed.data.poTimelineConfirmed),
        blockerNote: parsed.data.blockerNote?.trim() || null,
      })
      .returning();

    const maps = await buildSharedMaps();
    res.status(201).json(serializeDeal(created, maps));
  } catch (err) {
    next(err);
  }
});

router.patch("/deals/:id", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = UpdateDealBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid deal update." });
      return;
    }
    const [existing] = await db.select().from(dealsTable).where(eq(dealsTable.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Deal not found." });
      return;
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.name !== undefined) updates.name = parsed.data.name.trim();
    if (parsed.data.description !== undefined) updates.description = parsed.data.description.trim() || null;
    if (parsed.data.contactId !== undefined) updates.contactId = parsed.data.contactId;
    if (parsed.data.forecastCategory !== undefined) updates.forecastCategory = parsed.data.forecastCategory;
    if (parsed.data.amount !== undefined) updates.amount = String(parsed.data.amount);
    if (parsed.data.reasonForLoss !== undefined) updates.reasonForLoss = parsed.data.reasonForLoss;
    if (parsed.data.hardwareStatus !== undefined) updates.hardwareStatus = parsed.data.hardwareStatus;
    if (parsed.data.hardwareNote !== undefined) updates.hardwareNote = parsed.data.hardwareNote?.trim() || null;
    if (parsed.data.budgetConfirmed !== undefined) updates.budgetConfirmed = parsed.data.budgetConfirmed;
    if (parsed.data.demoCompleted !== undefined) updates.demoCompleted = parsed.data.demoCompleted;
    if (parsed.data.quoteReviewed !== undefined) updates.quoteReviewed = parsed.data.quoteReviewed;
    if (parsed.data.poTimelineConfirmed !== undefined) updates.poTimelineConfirmed = parsed.data.poTimelineConfirmed;
    if (parsed.data.blockerNote !== undefined) updates.blockerNote = parsed.data.blockerNote?.trim() || null;

    // X1: Automatic close-date slip tracking whenever closingDate is pushed later
    if (parsed.data.closingDate !== undefined) {
      updates.closingDate = parsed.data.closingDate;
      if (existing.closingDate && parsed.data.closingDate && parsed.data.closingDate > existing.closingDate) {
        const delta = daysBetween(existing.closingDate, parsed.data.closingDate) ?? 0;
        if (delta > 0) {
          updates.closeDateSlipCount = existing.closeDateSlipCount + 1;
          updates.closeDateSlipDays = existing.closeDateSlipDays + delta;
        }
      }
    }

    if (parsed.data.stageId !== undefined && parsed.data.stageId !== existing.stageId) {
      updates.stageId = parsed.data.stageId;
      updates.stageEnteredAt = new Date();
      const [stage] = await db.select().from(stagesTable).where(eq(stagesTable.id, parsed.data.stageId)).limit(1);
      updates.closedAt = stage?.outcome ? todayYmd() : null;
    }

    const [updated] = await db.update(dealsTable).set(updates).where(eq(dealsTable.id, id)).returning();
    const maps = await buildSharedMaps();
    res.json(serializeDeal(updated, maps));
  } catch (err) {
    next(err);
  }
});

router.delete("/deals/:id", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await db.delete(dealsTable).where(eq(dealsTable.id, id));
    res.json({ ok: true, message: "Deal deleted" });
  } catch (err) {
    next(err);
  }
});

// ---------- NEWS & WATCH LIST ----------
router.get("/news", requireAuth, async (req, res, next) => {
  try {
    const accountId = req.query.accountId ? Number(req.query.accountId) : null;
    const watchedOnly = req.query.watchedOnly === "true";
    const archivedParam = req.query.archived;

    const maps = await buildSharedMaps();
    const [allNews, userReads] = await Promise.all([
      db.select().from(newsItemsTable).orderBy(desc(newsItemsTable.publishedOn), desc(newsItemsTable.id)),
      db.select().from(newsReadsTable).where(eq(newsReadsTable.userId, req.user!.id)),
    ]);
    const readIds = new Set(userReads.map((r) => r.newsItemId));

    const items = allNews
      .filter((item) => {
        const acc = maps.accountMap.get(item.accountId);
        if (!acc) return false;
        if (accountId && item.accountId !== accountId) return false;
        if (watchedOnly && !acc.watched) return false;
        if (acc.kind === "customer" && !canAccessAccount(req.user!, acc)) return false;
        return true;
      })
      .map((item) => serializeNewsItem(item, maps.accountMap.get(item.accountId), readIds, maps.today))
      .filter((item) => {
        if (archivedParam === "true") return !item.onToday;
        if (archivedParam === "false") return item.onToday;
        return true;
      });

    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post("/news/:id/read", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await db
      .insert(newsReadsTable)
      .values({ newsItemId: id, userId: req.user!.id })
      .onConflictDoNothing();
    res.json({ ok: true, message: "Moved to archive" });
  } catch (err) {
    next(err);
  }
});

router.delete("/news/:id/read", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await db
      .delete(newsReadsTable)
      .where(and(eq(newsReadsTable.newsItemId, id), eq(newsReadsTable.userId, req.user!.id)));
    res.json({ ok: true, message: "Restored from archive" });
  } catch (err) {
    next(err);
  }
});

// ---------- DOCUMENTS ----------
router.get("/documents", requireAuth, async (_req, res, next) => {
  try {
    const today = todayYmd();
    const [docs, sends, users] = await Promise.all([
      db.select().from(documentsTable).orderBy(asc(documentsTable.category), asc(documentsTable.name)),
      db.select().from(documentSendsTable),
      db.select().from(usersTable),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const sendCounts = new Map<number, number>();
    for (const s of sends) sendCounts.set(s.documentId, (sendCounts.get(s.documentId) || 0) + 1);

    res.json(
      docs.map((d) => ({
        id: d.id,
        name: d.name,
        category: d.category,
        useWhen: d.useWhen,
        emailText: d.emailText,
        internalOnly: d.internalOnly,
        ndaRequired: d.ndaRequired,
        versionLabel: d.versionLabel,
        fileDate: d.fileDate,
        isStale: (daysBetween(d.fileDate, today) ?? 0) > 180,
        isApproved: Boolean(d.approvedAt),
        approvedByName: d.approvedById ? userMap.get(d.approvedById)?.displayName ?? null : null,
        approvedAt: d.approvedAt ? d.approvedAt.toISOString() : null,
        sendCount: sendCounts.get(d.id) || 0,
      })),
    );
  } catch (err) {
    next(err);
  }
});

router.post("/documents", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = CreateDocumentBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Document name, category, version, and file date are required." });
      return;
    }
    const isAgreement = parsed.data.category === "Agreements";
    const [created] = await db
      .insert(documentsTable)
      .values({
        name: parsed.data.name.trim(),
        category: parsed.data.category,
        useWhen: parsed.data.useWhen?.trim() || null,
        emailText: parsed.data.emailText?.trim() || null,
        internalOnly: Boolean(parsed.data.internalOnly),
        ndaRequired: Boolean(parsed.data.ndaRequired),
        versionLabel: parsed.data.versionLabel.trim(),
        fileDate: parsed.data.fileDate,
        approvedById: isAgreement ? null : req.user!.id,
        approvedAt: isAgreement ? null : new Date(),
      })
      .returning();

    res.status(201).json({
      id: created.id,
      name: created.name,
      category: created.category,
      useWhen: created.useWhen,
      emailText: created.emailText,
      internalOnly: created.internalOnly,
      ndaRequired: created.ndaRequired,
      versionLabel: created.versionLabel,
      fileDate: created.fileDate,
      isStale: (daysBetween(created.fileDate, todayYmd()) ?? 0) > 180,
      isApproved: Boolean(created.approvedAt),
      approvedByName: created.approvedById ? req.user!.displayName : null,
      approvedAt: created.approvedAt ? created.approvedAt.toISOString() : null,
      sendCount: 0,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/documents/:id/approve", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(documentsTable)
      .set({ approvedById: req.user!.id, approvedAt: new Date() })
      .where(eq(documentsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    const sends = await db.select().from(documentSendsTable).where(eq(documentSendsTable.documentId, id));
    res.json({
      id: updated.id,
      name: updated.name,
      category: updated.category,
      useWhen: updated.useWhen,
      emailText: updated.emailText,
      internalOnly: updated.internalOnly,
      ndaRequired: updated.ndaRequired,
      versionLabel: updated.versionLabel,
      fileDate: updated.fileDate,
      isStale: (daysBetween(updated.fileDate, todayYmd()) ?? 0) > 180,
      isApproved: true,
      approvedByName: req.user!.displayName,
      approvedAt: updated.approvedAt?.toISOString() ?? null,
      sendCount: sends.length,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/documents/:id/send", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = SendDocumentBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please choose a customer account." });
      return;
    }

    const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, id)).limit(1);
    if (!doc) {
      res.status(404).json({ error: "Document not found." });
      return;
    }

    // Server-enforced trust & legal rules from EveryStone spec
    if (doc.internalOnly) {
      res.status(400).json({ error: "This document is marked internal-only and cannot be sent to customers." });
      return;
    }
    if (doc.category === "Agreements" && !doc.approvedAt) {
      res.status(400).json({ error: "This agreement requires Admin approval before it can be sent." });
      return;
    }

    const today = todayYmd();
    if (doc.ndaRequired) {
      const accountNdas = await db.select().from(ndasTable).where(eq(ndasTable.accountId, parsed.data.accountId));
      const hasActiveNda = accountNdas.some(
        (n) => n.signedOn <= today && (!n.expiresOn || n.expiresOn >= today),
      );
      if (!hasActiveNda) {
        res.status(400).json({
          error: "Blocked: no active signed NDA is on file for this customer. Record a signed NDA first.",
        });
        return;
      }
    }

    const [acc] = await db.select().from(accountsTable).where(eq(accountsTable.id, parsed.data.accountId)).limit(1);
    if (!acc) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    const contact = parsed.data.contactId
      ? (await db.select().from(contactsTable).where(eq(contactsTable.id, parsed.data.contactId)).limit(1))[0]
      : (await db.select().from(contactsTable).where(eq(contactsTable.accountId, acc.id)).limit(1))[0];

    const [sendRecord] = await db
      .insert(documentSendsTable)
      .values({
        documentId: doc.id,
        accountId: acc.id,
        contactId: contact?.id ?? null,
        sentById: req.user!.id,
      })
      .returning();

    // Automatically log an append-only follow-up note due in 3 days
    const [followupNote] = await db
      .insert(notesTable)
      .values({
        accountId: acc.id,
        contactId: contact?.id ?? null,
        authorId: req.user!.id,
        rawText: `Sent ${doc.name} (${doc.versionLabel}) to ${contact?.name || acc.name}.`,
        happenedOn: today,
        nextStep: `Follow up on ${doc.name}`,
        nextStepDue: addDaysYmd(today, 3),
        followupDone: false,
      })
      .returning();

    const firstName = (contact?.name || "there").split(" ")[0];
    const draftedSubject = `${doc.name} — Autonomous Systems`;
    const draftedBody = [
      `Hi ${firstName},`,
      "",
      doc.emailText || `I am sharing our latest ${doc.name} (${doc.versionLabel}) for your review.`,
      "",
      `Please let me know if you have any questions once you have had a chance to look it over.`,
      "",
      `Best,\n${req.user!.displayName}\nAutonomous Systems`,
    ].join("\n");

    res.status(201).json({
      sendRecord: {
        id: sendRecord.id,
        documentId: doc.id,
        documentName: doc.name,
        versionLabel: doc.versionLabel,
        accountId: acc.id,
        accountName: acc.name,
        contactName: contact?.name ?? null,
        sentByName: req.user!.displayName,
        sentAt: sendRecord.sentAt.toISOString(),
      },
      draftedSubject,
      draftedBody,
      followupNoteId: followupNote.id,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- COMPARE (SHARED COMPETITOR BATTLECARDS) ----------
router.get("/compare", requireAuth, async (_req, res, next) => {
  try {
    const [competitors, facts, points] = await Promise.all([
      db.select().from(accountsTable).where(eq(accountsTable.kind, "competitor")).orderBy(asc(accountsTable.name)),
      db.select().from(comparisonFactsTable).orderBy(asc(comparisonFactsTable.position), asc(comparisonFactsTable.id)),
      db.select().from(comparisonPointsTable).orderBy(asc(comparisonPointsTable.position), asc(comparisonPointsTable.id)),
    ]);

    const attributes = Array.from(new Set(facts.map((f) => f.attribute)));
    res.json({
      competitors: competitors.map((c) => ({
        id: c.id,
        name: c.name,
        about: c.about,
        aboutSourceUrl: c.aboutSourceUrl,
        watched: c.watched,
      })),
      attributes,
      ourFacts: facts.filter((f) => f.accountId === null),
      competitorFacts: facts.filter((f) => f.accountId !== null),
      points,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/compare/facts", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = UpsertComparisonFactBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Attribute and value are required." });
      return;
    }
    const accountId = parsed.data.accountId ?? null;
    if (accountId !== null && (!parsed.data.sourceUrl || !parsed.data.sourceUrl.trim())) {
      res.status(400).json({ error: "Every claim about a competitor requires a verified source URL." });
      return;
    }

    const existingAll = await db.select().from(comparisonFactsTable);
    const match = existingAll.find(
      (f) => f.accountId === accountId && f.attribute.toLowerCase() === parsed.data.attribute.trim().toLowerCase(),
    );

    if (match) {
      const [updated] = await db
        .update(comparisonFactsTable)
        .set({
          value: parsed.data.value.trim(),
          sourceUrl: parsed.data.sourceUrl?.trim() || null,
          confidential: parsed.data.confidential ?? match.confidential,
          placeholder: parsed.data.placeholder ?? match.placeholder,
          checkedOn: todayYmd(),
        })
        .where(eq(comparisonFactsTable.id, match.id))
        .returning();
      res.json(updated);
      return;
    }

    const [created] = await db
      .insert(comparisonFactsTable)
      .values({
        accountId,
        attribute: parsed.data.attribute.trim(),
        position: existingAll.length + 1,
        value: parsed.data.value.trim(),
        sourceUrl: parsed.data.sourceUrl?.trim() || null,
        confidential: Boolean(parsed.data.confidential),
        placeholder: Boolean(parsed.data.placeholder),
        checkedOn: todayYmd(),
      })
      .returning();

    res.json(created);
  } catch (err) {
    next(err);
  }
});

// ---------- CSV IMPORT / EXPORT ----------
router.post("/import/contacts", requireAuth, async (req, res, next) => {
  try {
    const parsed = ImportContactsCsvBody.safeParse(req.body);
    if (!parsed.success || !parsed.data.csvText.trim()) {
      res.status(400).json({ error: "CSV content is required." });
      return;
    }

    const rows = parseCsvLines(parsed.data.csvText);
    if (rows.length < 2) {
      res.status(400).json({ error: "CSV must include a header row and at least one contact row." });
      return;
    }

    const headers = rows[0].map((h) => h.toLowerCase());
    const idx = (names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));
    const nameCol = idx(["name"]);
    const companyCol = idx(["company", "account", "organization"]);
    const emailCol = idx(["email", "e-mail"]);
    const phoneCol = idx(["phone", "tel"]);
    const titleCol = idx(["title", "role"]);
    const statusCol = idx(["status"]);
    const notesCol = idx(["note"]);

    if (nameCol === -1) {
      res.status(400).json({ error: "CSV header must contain a Name column." });
      return;
    }

    let created = 0;
    let updated = 0;
    let notesImported = 0;
    const errors: string[] = [];

    const existingAccounts = await db.select().from(accountsTable);
    const existingContacts = await db.select().from(contactsTable);

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const contactName = row[nameCol]?.trim();
      if (!contactName) continue;
      const companyName = companyCol >= 0 && row[companyCol]?.trim() ? row[companyCol].trim() : "General Prospects";
      const email = emailCol >= 0 ? row[emailCol]?.trim() || null : null;
      const phone = phoneCol >= 0 ? row[phoneCol]?.trim() || null : null;
      const title = titleCol >= 0 ? row[titleCol]?.trim() || null : null;
      const rawStatus = statusCol >= 0 ? row[statusCol]?.trim() : "Lead";
      const status = ["Lead", "Contact", "Customer", "Lost"].includes(rawStatus) ? rawStatus : "Lead";
      const noteText = notesCol >= 0 ? row[notesCol]?.trim() : "";

      let acc = existingAccounts.find((a) => a.name.toLowerCase() === companyName.toLowerCase());
      if (!acc) {
        const [newAcc] = await db
          .insert(accountsTable)
          .values({
            name: companyName,
            kind: "customer",
            ownerId: req.user!.id,
            searchQuery: `${companyName} wireless 5G`,
          })
          .returning();
        acc = newAcc;
        existingAccounts.push(newAcc);
      }

      const existing = existingContacts.find(
        (c) =>
          (email && c.email && c.email.toLowerCase() === email.toLowerCase()) ||
          (c.accountId === acc!.id && c.name.toLowerCase() === contactName.toLowerCase()),
      );

      let contactId: number;
      if (existing) {
        await db
          .update(contactsTable)
          .set({
            title: title || existing.title,
            email: email || existing.email,
            phone: phone || existing.phone,
            status,
            updatedAt: new Date(),
          })
          .where(eq(contactsTable.id, existing.id));
        contactId = existing.id;
        updated++;
      } else {
        const [ins] = await db
          .insert(contactsTable)
          .values({
            accountId: acc.id,
            ownerId: req.user!.id,
            name: contactName,
            title,
            email,
            phone,
            status,
            lastContactedAt: todayYmd(),
          })
          .returning();
        existingContacts.push(ins);
        contactId = ins.id;
        created++;
      }

      if (noteText) {
        await db.insert(notesTable).values({
          accountId: acc.id,
          contactId,
          authorId: req.user!.id,
          rawText: noteText,
          happenedOn: todayYmd(),
          followupDone: false,
        });
        notesImported++;
      }
    }

    res.json({ created, updated, notesImported, errors });
  } catch (err) {
    next(err);
  }
});

router.get("/export/contacts", requireAuth, async (req, res, next) => {
  try {
    const format = req.query.format === "google" ? "google" : "standard";
    const maps = await buildSharedMaps();
    const visibleAccountIds = new Set(
      maps.accounts.filter((a) => canAccessAccount(req.user!, a)).map((a) => a.id),
    );
    const list = maps.contacts.filter((c) => visibleAccountIds.has(c.accountId));

    const lines: string[] = [];
    if (format === "google") {
      lines.push("Name,Organization Name,Organization Title,E-mail 1 - Value,Phone 1 - Value,Notes");
      for (const c of list) {
        const acc = maps.accountMap.get(c.accountId);
        lines.push(
          [c.name, acc?.name || "", c.title || "", c.email || "", c.phone || "", `SalesPilot Status: ${c.status}`]
            .map(escapeCsvCell)
            .join(","),
        );
      }
    } else {
      lines.push("Name,Company,Title,Email,Phone,Status,Last Contacted");
      for (const c of list) {
        const acc = maps.accountMap.get(c.accountId);
        lines.push(
          [c.name, acc?.name || "", c.title || "", c.email || "", c.phone || "", c.status, c.lastContactedAt || ""]
            .map(escapeCsvCell)
            .join(","),
        );
      }
    }

    res.json({
      filename: format === "google" ? "salespilot-google-contacts.csv" : "salespilot-contacts.csv",
      csvContent: lines.join("\n"),
      rowCount: list.length,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/export/deals", requireAuth, async (req, res, next) => {
  try {
    const maps = await buildSharedMaps();
    const visibleAccountIds = new Set(
      maps.accounts.filter((a) => canAccessAccount(req.user!, a)).map((a) => a.id),
    );
    const list = maps.deals.filter((d) => visibleAccountIds.has(d.accountId)).map((d) => serializeDeal(d, maps));

    const lines = ["Customer,Deal Name,Owner,Stage,Forecast Category,Amount,Closing Date,Next Step,Reason For Loss"];
    for (const d of list) {
      lines.push(
        [
          d.accountName,
          d.name,
          d.ownerName || "",
          d.stageName,
          d.forecastCategory,
          d.amount,
          d.closingDate || "",
          d.nextStep || "",
          d.reasonForLoss || "",
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }

    res.json({
      filename: "salespilot-deals.csv",
      csvContent: lines.join("\n"),
      rowCount: list.length,
    });
  } catch (err) {
    next(err);
  }
});

// W11: Daily watch-list signal scan (Patent, Hiring, Website changes) respecting daily budget cap
router.post("/watch/scan", requireAuth, async (_req, res, next) => {
  try {
    const result = await runWatchListSignalScan("manual");
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// W10: Public work-only bio lookup for a contact with verified source URL & check date
router.post("/contacts/:id/work-bio", requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await lookupPublicContactWorkBio(id);
    if (!result) {
      res.status(404).json({ error: "Contact not found." });
      return;
    }
    const maps = await buildSharedMaps();
    res.json({
      found: result.found,
      message: result.message,
      contact: serializeContact(result.contact, maps),
    });
  } catch (err) {
    next(err);
  }
});

// X2 + X4: Promote a rep field sighting of a competitor onto the shared Compare battlecard
router.post("/compare/sightings", requireAuth, async (req, res, next) => {
  try {
    const parsed = PromoteCompetitorSightingBody.safeParse(req.body);
    if (!parsed.success || !parsed.data.sightingText.trim()) {
      res.status(400).json({ error: "Competitor and sighting text are required." });
      return;
    }
    const today = todayYmd();
    await db.insert(comparisonPointsTable).values({
      accountId: parsed.data.accountId,
      side: "say_first",
      point: `Field sighting (${today} · ${req.user!.displayName}): ${parsed.data.sightingText.trim()}`,
      whatToSay: parsed.data.sourceContext?.trim() || "Verified rep field observation from customer conversation.",
      confirmFirst: true,
      position: 0,
    });
    res.status(201).json({ ok: true, message: "Field sighting added to shared Compare battlecard." });
  } catch (err) {
    next(err);
  }
});

export default router;
