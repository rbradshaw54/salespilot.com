import { eq, desc, gte, sql } from "drizzle-orm";
import {
  db,
  accountsTable,
  contactsTable,
  newsItemsTable,
  newsRunsTable,
  systemSettingsTable,
} from "@workspace/db";
import { todayYmd } from "./helpers";
import { logger } from "./logger";

export interface ParsedRssItem {
  title: string;
  link: string;
  pubDate: string;
  sourceName: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

export async function fetchGoogleNewsRss(query: string, maxItems = 3): Promise<ParsedRssItem[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "SalesPilot-Scout/1.0 (+https://salespilot.com)" },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: ParsedRssItem[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(xml)) !== null && items.length < maxItems) {
      const block = match[1];
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
      const pubMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);
      if (!titleMatch || !linkMatch) continue;
      const rawTitle = decodeXmlEntities(titleMatch[1]);
      const sourceName = sourceMatch ? decodeXmlEntities(sourceMatch[1]) : "Google News";
      // Strip trailing " - SourceName" from Google News titles if present
      const cleanTitle = rawTitle.endsWith(` - ${sourceName}`)
        ? rawTitle.slice(0, -(` - ${sourceName}`).length).trim()
        : rawTitle;
      const parsedDate = pubMatch ? new Date(pubMatch[1]) : new Date();
      const ymd = Number.isNaN(parsedDate.getTime())
        ? todayYmd()
        : parsedDate.toISOString().slice(0, 10);
      items.push({
        title: cleanTitle,
        link: decodeXmlEntities(linkMatch[1]),
        pubDate: ymd,
        sourceName,
      });
    }
    return items;
  } catch (err) {
    logger.warn({ err, query }, "Public RSS scout fetch failed");
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function getOrCreateSettings() {
  let [row] = await db
    .select()
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, "default"))
    .limit(1);

  if (!row) {
    [row] = await db
      .insert(systemSettingsTable)
      .values({ key: "default" })
      .onConflictDoNothing()
      .returning();
    if (!row) {
      [row] = await db
        .select()
        .from(systemSettingsTable)
        .where(eq(systemSettingsTable.key, "default"))
        .limit(1);
    }
  }

  const startOfDay = new Date(`${todayYmd()}T00:00:00.000Z`);
  const [usage] = await db
    .select({ total: sql<number>`coalesce(sum(${newsRunsTable.searches}), 0)::int` })
    .from(newsRunsTable)
    .where(gte(newsRunsTable.startedAt, startOfDay));

  const [lastRun] = await db
    .select()
    .from(newsRunsTable)
    .orderBy(desc(newsRunsTable.startedAt))
    .limit(1);

  return {
    ...row,
    searchesUsedToday: usage?.total ?? 0,
    lastRunAt: lastRun?.startedAt ? lastRun.startedAt.toISOString() : null,
    lastRunStatus: lastRun?.status ?? null,
  };
}

export async function runOvernightNewsScout(startedBy: "schedule" | "manual" = "manual") {
  const settings = await getOrCreateSettings();
  let remaining = Math.max(0, settings.dailySearchBudget - settings.searchesUsedToday);

  if (remaining <= 0) {
    return {
      status: "budget_capped",
      searchesUsed: 0,
      dailyBudgetRemaining: 0,
      itemsAdded: 0,
      accountsScanned: 0,
      message: `Daily search budget cap reached (${settings.dailySearchBudget}/${settings.dailySearchBudget} searches used today).`,
    };
  }

  const accounts = await db.select().from(accountsTable);
  const targets = accounts.filter((a) => a.searchQuery && a.searchQuery.trim().length > 0 && !a.dismissedAt);

  const [run] = await db
    .insert(newsRunsTable)
    .values({ startedBy, status: "running", searches: 0, itemsAdded: 0 })
    .returning();

  const existingItems = await db.select().from(newsItemsTable);
  const existingKeys = new Set(existingItems.map((i) => `${i.accountId}::${i.headline.toLowerCase()}`));

  let searchesUsed = 0;
  let itemsAdded = 0;
  let accountsScanned = 0;

  for (const acc of targets) {
    if (remaining <= 0) break;
    // STRICT PRIVACY RULE: Only accounts.search_query leaves the server — NEVER note text!
    const query = acc.searchQuery!.trim();
    searchesUsed++;
    remaining--;
    accountsScanned++;

    const articles = await fetchGoogleNewsRss(query, 2);
    for (const art of articles) {
      const key = `${acc.id}::${art.title.toLowerCase()}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      await db.insert(newsItemsTable).values({
        accountId: acc.id,
        signal: "News",
        publishedOn: art.pubDate,
        headline: art.title,
        summary: `Verified public news item found via search query "${query}".`,
        sourceName: art.sourceName,
        sourceUrl: art.link,
        suggestedMove:
          acc.kind === "competitor"
            ? "Review this competitor update and check if it affects any open proposals."
            : "Reference this public news item as a timely opener on your next check-in.",
        openingLine:
          acc.kind === "competitor"
            ? null
            : `Saw the recent news on "${art.title.slice(0, 70)}" — congrats to the team. How is that shaping your wireless monitoring plans?`,
      });
      itemsAdded++;
    }
  }

  const finalStatus = remaining === 0 && accountsScanned < targets.length ? "partly" : "ok";
  await db
    .update(newsRunsTable)
    .set({
      finishedAt: new Date(),
      status: finalStatus,
      searches: searchesUsed,
      itemsAdded,
    })
    .where(eq(newsRunsTable.id, run.id));

  return {
    status: finalStatus,
    searchesUsed,
    dailyBudgetRemaining: remaining,
    itemsAdded,
    accountsScanned,
    message:
      itemsAdded > 0
        ? `Scanned ${accountsScanned} accounts (${searchesUsed} searches) and added ${itemsAdded} verified news items.`
        : `Scanned ${accountsScanned} accounts (${searchesUsed} searches). Nothing new found.`,
  };
}

export async function runWatchListSignalScan(startedBy: "schedule" | "manual" = "manual") {
  const settings = await getOrCreateSettings();
  let remaining = Math.max(0, settings.dailySearchBudget - settings.searchesUsedToday);

  if (remaining <= 0) {
    return {
      status: "budget_capped",
      searchesUsed: 0,
      dailyBudgetRemaining: 0,
      itemsAdded: 0,
      accountsScanned: 0,
      message: `Daily search budget cap reached (${settings.dailySearchBudget}/${settings.dailySearchBudget} searches used today).`,
    };
  }

  const accounts = await db.select().from(accountsTable);
  const watched = accounts.filter((a) => a.watched && (a.searchQuery || a.name));

  const [run] = await db
    .insert(newsRunsTable)
    .values({ startedBy, status: "running", searches: 0, itemsAdded: 0 })
    .returning();

  const existingItems = await db.select().from(newsItemsTable);
  const existingKeys = new Set(existingItems.map((i) => `${i.accountId}::${i.headline.toLowerCase()}`));

  const signalProbes: Array<{ signal: string; suffix: string; move: string }> = [
    { signal: "Patent", suffix: "patent OR USPTO", move: "Check if this filing overlaps with Xense autonomous RF sensing." },
    { signal: "Hiring", suffix: "hiring OR careers OR RF engineer", move: "Hiring signals roadmap investment — note which regions or product lines are expanding." },
    { signal: "Website changes", suffix: "launch OR release OR announcement", move: "Check their product page for new positioning or feature claims." },
  ];

  let searchesUsed = 0;
  let itemsAdded = 0;
  let accountsScanned = 0;

  for (const acc of watched) {
    if (remaining <= 0) break;
    const baseQuery = (acc.searchQuery || acc.name).trim();
    accountsScanned++;

    for (const probe of signalProbes) {
      if (remaining <= 0) break;
      searchesUsed++;
      remaining--;
      const articles = await fetchGoogleNewsRss(`${baseQuery} ${probe.suffix}`, 1);
      for (const art of articles) {
        const key = `${acc.id}::${art.title.toLowerCase()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        await db.insert(newsItemsTable).values({
          accountId: acc.id,
          signal: probe.signal,
          publishedOn: art.pubDate,
          headline: art.title,
          summary: `Verified ${probe.signal.toLowerCase()} signal found for ${acc.name}.`,
          sourceName: art.sourceName,
          sourceUrl: art.link,
          suggestedMove: probe.move,
          openingLine: null,
        });
        itemsAdded++;
      }
    }
  }

  const finalStatus = remaining === 0 && accountsScanned < watched.length ? "partly" : "ok";
  await db
    .update(newsRunsTable)
    .set({
      finishedAt: new Date(),
      status: finalStatus,
      searches: searchesUsed,
      itemsAdded,
    })
    .where(eq(newsRunsTable.id, run.id));

  return {
    status: finalStatus,
    searchesUsed,
    dailyBudgetRemaining: remaining,
    itemsAdded,
    accountsScanned,
    message:
      itemsAdded > 0
        ? `Scanned ${accountsScanned} watched companies across Patent, Hiring & Website signals (${searchesUsed} searches) and added ${itemsAdded} verified items.`
        : `Scanned ${accountsScanned} watched companies (${searchesUsed} searches). Nothing new found.`,
  };
}

export async function lookupPublicContactWorkBio(contactId: number) {
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, contactId)).limit(1);
  if (!contact) return null;
  const [account] = await db.select().from(accountsTable).where(eq(accountsTable.id, contact.accountId)).limit(1);
  if (!account) return null;

  // Work info ONLY: public press / company mentions for name + company
  const query = `"${contact.name}" "${account.name}"`;
  const articles = await fetchGoogleNewsRss(query, 2);
  const today = todayYmd();

  if (articles.length > 0) {
    const top = articles[0];
    const workBio = `${contact.title ? `${contact.title} at ` : ""}${account.name}. Publicly referenced in ${top.sourceName} (${top.pubDate}): "${top.title}".`;
    const [updated] = await db
      .update(contactsTable)
      .set({
        bio: workBio,
        bioSourceUrl: top.link,
        bioCheckedOn: today,
        updatedAt: new Date(),
      })
      .where(eq(contactsTable.id, contactId))
      .returning();
    return {
      found: true,
      message: `Verified public work mention found in ${top.sourceName} (${top.pubDate}).`,
      contact: updated,
    };
  }

  // Mark checkedOn even when nothing public was found (no guessing!)
  const [updated] = await db
    .update(contactsTable)
    .set({ bioCheckedOn: today, updatedAt: new Date() })
    .where(eq(contactsTable.id, contactId))
    .returning();

  return {
    found: false,
    message: "Nothing verified found in public work sources. You can paste a verified company bio and source link manually.",
    contact: updated,
  };
}

let schedulerStarted = false;
export function startOvernightScoutScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;
  // Check once every 30 minutes if overnight schedule hour matches and no scheduled run happened today
  setInterval(async () => {
    try {
      const settings = await getOrCreateSettings();
      if (!settings.overnightScoutEnabled) return;
      const nowUtcHour = new Date().getUTCHours();
      if (nowUtcHour !== settings.overnightScoutHourUtc) return;

      const startOfDay = new Date(`${todayYmd()}T00:00:00.000Z`);
      const runsToday = await db
        .select()
        .from(newsRunsTable)
        .where(gte(newsRunsTable.startedAt, startOfDay));
      const alreadyRan = runsToday.some((r) => r.startedBy === "schedule");
      if (alreadyRan) return;

      logger.info("Running scheduled overnight SalesPilot news & watch-list scout...");
      await runOvernightNewsScout("schedule");
      await runWatchListSignalScan("schedule");
    } catch (err) {
      logger.error({ err }, "Overnight scout scheduler tick failed");
    }
  }, 30 * 60 * 1000);
}
