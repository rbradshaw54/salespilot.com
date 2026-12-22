import { format, formatDistanceToNowStrict, parseISO, isValid } from "date-fns";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const money = (n?: number | null) => usd.format(n ?? 0);
export const compactMoney = (n?: number | null) => {
  const v = n ?? 0;
  if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (Math.abs(v) >= 1_000) return `$${(v / 1_000).toFixed(1)}k`;
  return usd.format(v);
};

function toDate(d?: string | null) {
  if (!d) return null;
  const x = d.length <= 10 ? parseISO(d) : new Date(d);
  return isValid(x) ? x : null;
}
export const day = (d?: string | null) => { const x = toDate(d); return x ? format(x, "MMM d, yyyy") : "—"; };
export const dayShort = (d?: string | null) => { const x = toDate(d); return x ? format(x, "MMM d") : "—"; };
export const dateTime = (d?: string | null) => { const x = toDate(d); return x ? format(x, "MMM d, yyyy 'at' h:mm a") : "—"; };
export const ago = (d?: string | null) => { const x = toDate(d); return x ? `${formatDistanceToNowStrict(x)} ago` : "never"; };
export const today = () => format(new Date(), "yyyy-MM-dd");

export function errMsg(e: unknown, fallback = "Something went wrong."): string {
  const anyE = e as { data?: { error?: string } | null; message?: string } | null;
  return anyE?.data?.error || anyE?.message || fallback;
}

export function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type Tone = "green" | "yellow" | "red" | "blue" | "slate";
export function toneFor(v?: string | null): Tone {
  const s = (v ?? "").toLowerCase();
  if (/green|fresh|current|active|won|commit|customer|approved/.test(s)) return "green";
  if (/yellow|aging|warm|watch|pipeline|lead/.test(s)) return "yellow";
  if (/red|stale|cold|overdue|lost/.test(s)) return "red";
  if (/blue|best|contact|open|new/.test(s)) return "blue";
  return "slate";
}
export const forecastTone = (f: string): Tone =>
  f === "Commit" ? "green" : f === "Best Case" ? "blue" : f === "Pipeline" ? "yellow" : "slate";
export const FORECASTS = ["Commit", "Best Case", "Pipeline", "Omitted"];
export const initials = (n?: string | null) => (n ?? "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
