export function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysYmd(baseYmd: string, days: number): string {
  const d = new Date(`${baseYmd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(olderYmd: string | null | undefined, newerYmd: string = todayYmd()): number | null {
  if (!olderYmd) return null;
  const a = new Date(`${olderYmd}T12:00:00Z`).getTime();
  const b = new Date(`${newerYmd}T12:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

export function computeStaleness(lastUpdate: string | null, isClosed: boolean): string {
  if (isClosed) return "closed";
  const days = daysBetween(lastUpdate);
  if (days === null || days > 60) return "red";
  if (days > 30) return "amber";
  return "ok";
}

export function computeContactFreshness(lastContactedAt: string | null): { days: number | null; status: string } {
  const days = daysBetween(lastContactedAt);
  if (days === null) return { days: null, status: "red" };
  if (days <= 30) return { days, status: "green" };
  if (days <= 90) return { days, status: "yellow" };
  return { days, status: "red" };
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export interface ParsedNoteAccountCandidate {
  id: number;
  name: string;
  kind: string;
  aliases: string[];
}

export interface ParsedNoteContactCandidate {
  id: number;
  accountId: number;
  name: string;
}

export interface ParsedNoteDealCandidate {
  id: number;
  accountId: number;
  name: string;
  outcome: string | null;
}

export interface ParsedNoteDocumentCandidate {
  id: number;
  name: string;
  category: string;
  ndaRequired: boolean;
  internalOnly: boolean;
}

export function parsePlainEnglishNote(
  rawText: string,
  accounts: ParsedNoteAccountCandidate[],
  contacts: ParsedNoteContactCandidate[],
  deals: ParsedNoteDealCandidate[],
  documents: ParsedNoteDocumentCandidate[] = [],
  activeNdaAccountIds: Set<number> = new Set(),
) {
  const lower = rawText.toLowerCase();
  const today = todayYmd();

  // 1. Determine happenedOn date
  let happenedOn = today;
  if (/\byesterday\b/.test(lower)) {
    happenedOn = addDaysYmd(today, -1);
  } else if (/\blast week\b/.test(lower)) {
    happenedOn = addDaysYmd(today, -7);
  }

  // 2. Match customer/prospect account vs competitor mentions
  let matchedAccount: ParsedNoteAccountCandidate | null = null;
  let mentionedCompetitor: ParsedNoteAccountCandidate | null = null;

  for (const acc of accounts) {
    const names = [acc.name, ...(acc.aliases || [])].filter(Boolean);
    const hit = names.some((n) => lower.includes(n.toLowerCase()));
    if (!hit) continue;
    if (acc.kind === "competitor") {
      if (!mentionedCompetitor) mentionedCompetitor = acc;
    } else if (!matchedAccount) {
      matchedAccount = acc;
    }
  }

  // 3. Match existing contact or extract new contact name
  let matchedContact: ParsedNoteContactCandidate | null = null;
  let extractedContactName: string | null = null;
  let isNewContact = false;

  const accountContacts = matchedAccount
    ? contacts.filter((c) => c.accountId === matchedAccount!.id)
    : contacts;

  for (const c of accountContacts) {
    const first = c.name.split(" ")[0]?.toLowerCase() || "";
    if (lower.includes(c.name.toLowerCase()) || (first.length >= 3 && new RegExp(`\\b${first}\\b`, "i").test(rawText))) {
      matchedContact = c;
      extractedContactName = c.name;
      break;
    }
  }

  if (!matchedContact) {
    const nameMatch = rawText.match(/(?:talked to|spoke with|met with|called|emailed|chatted with)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    if (nameMatch?.[1]) {
      extractedContactName = nameMatch[1];
      isNewContact = true;
    }
  }

  // 4. Match open deal for that account
  let dealId: number | null = null;
  if (matchedAccount) {
    const openDeal = deals.find((d) => d.accountId === matchedAccount!.id && d.outcome === null);
    if (openDeal) dealId = openDeal.id;
  }

  // 5. Extract next step & due date
  let nextStep: string | null = null;
  let nextStepDue: string | null = null;

  if (/\bdemo\b/.test(lower)) {
    nextStep = "Schedule Xense + Now! demo";
  } else if (/\bproposal\b|\bquote\b|\bpricing\b/.test(lower)) {
    nextStep = "Send pricing proposal";
  } else if (/\bnda\b/.test(lower)) {
    nextStep = "Send standard NDA for signature";
  } else if (/\bsend\b|\bdata\s?sheet\b|\binfo(?:rmation)?\b|\bdeck\b/.test(lower)) {
    nextStep = "Send requested product information";
  } else if (/\bfollow[\s-]?up\b|\bcheck back\b|\bcall back\b/.test(lower)) {
    nextStep = "Follow up on conversation";
  } else if (/\bintro\b|\bintroduce\b/.test(lower)) {
    nextStep = "Follow up on introduction";
  }

  if (/\btomorrow\b/.test(lower)) {
    nextStepDue = addDaysYmd(today, 1);
  } else if (/\bnext week\b/.test(lower)) {
    nextStepDue = addDaysYmd(today, 7);
  } else if (/\bthis week\b|\bfriday\b/.test(lower)) {
    nextStepDue = addDaysYmd(today, 3);
  } else if (/\bnext month\b/.test(lower)) {
    nextStepDue = addDaysYmd(today, 30);
  } else {
    const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    for (let i = 0; i < months.length; i++) {
      if (new RegExp(`\\bin\\s+${months[i]}\\b`, "i").test(rawText)) {
        const now = new Date();
        const year = i < now.getUTCMonth() ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
        nextStepDue = `${year}-${String(i + 1).padStart(2, "0")}-10`;
        break;
      }
    }
  }

  if (nextStep && !nextStepDue) {
    nextStepDue = addDaysYmd(today, 3);
  }

  // 6. Detect interactionType (customer_replied | outbound_waiting | meeting_demo) for 1-5 responsiveness automation
  let interactionType: "customer_replied" | "outbound_waiting" | "meeting_demo" = "customer_replied";
  if (/\b(voicemail|no reply|no response|waiting on|left a message|pinged|emailed|reached out|sent follow[\s-]?up|chased)\b/.test(lower)) {
    interactionType = "outbound_waiting";
  } else if (/\b(demo|site walk|on-site|onsite|met with|showed them|walkthrough)\b/.test(lower)) {
    interactionType = "meeting_demo";
  }

  // 7. Match requested collateral/agreement for NDA-checked email drafting
  let requestedDoc: ParsedNoteDocumentCandidate | null = null;
  const externalDocs = documents.filter((d) => !d.internalOnly);
  if (/\bnda\b/.test(lower)) {
    requestedDoc = externalDocs.find((d) => d.name.toLowerCase().includes("nda")) ?? null;
  } else if (/\bloan\b|\beval(?:uation)?\s+kit\b/.test(lower)) {
    requestedDoc = externalDocs.find((d) => d.name.toLowerCase().includes("loan")) ?? null;
  } else if (/\bdata\s?sheet\b|\bspec\b|\bcbrs\b|\bxense\b/.test(lower)) {
    requestedDoc =
      externalDocs.find((d) => d.name.toLowerCase().includes("datasheet") || d.name.toLowerCase().includes("spec")) ??
      externalDocs.find((d) => d.category === "Sales collateral") ??
      null;
  } else if (/\boverview\b|\bdeck\b|\bbrochure\b|\binfo(?:rmation)?\b/.test(lower)) {
    requestedDoc =
      externalDocs.find((d) => d.name.toLowerCase().includes("overview") || d.name.toLowerCase().includes("deck")) ??
      externalDocs.find((d) => d.category === "Sales collateral") ??
      null;
  }

  const accountHasNda = matchedAccount ? activeNdaAccountIds.has(matchedAccount.id) : false;

  return {
    rawText,
    accountId: matchedAccount?.id ?? null,
    accountName: matchedAccount?.name ?? null,
    contactId: matchedContact?.id ?? null,
    contactName: extractedContactName,
    dealId,
    happenedOn,
    nextStep,
    nextStepDue,
    isNewContact,
    mentionedCompetitorId: mentionedCompetitor?.id ?? null,
    mentionedCompetitorName: mentionedCompetitor?.name ?? null,
    interactionType,
    requestedDocumentId: requestedDoc?.id ?? null,
    requestedDocumentName: requestedDoc?.name ?? null,
    accountHasNda,
    ndaRequired: requestedDoc?.ndaRequired ?? false,
  };
}

export function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function parseCsvLines(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\n") {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = "";
      } else if (ch !== "\r") {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}
