import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListAccounts,
  useListNews,
  useGetAccount,
  useRunWatchListScan,
  getListAccountsQueryKey,
  getListNewsQueryKey,
  getGetAccountQueryKey,
  getGetSystemSettingsQueryKey,
  type AccountSummary,
  type NewsItem,
} from "@workspace/api-client-react";
import { Eye, ChevronDown, Presentation, Radar } from "lucide-react";
import { PageHeader, Empty, ErrorBox, SkelRows, Pill, Seg, Suggestion, Source, Skel, Btn } from "@/components/kit";
import { NewsCard } from "@/components/news-card";
import { useToast } from "@/hooks/use-toast";
import { day, errMsg } from "@/lib/fmt";
import { cn } from "@/lib/utils";

const SIGNALS = ["News", "Product", "Patent", "Leaders", "Hiring", "Website changes", "Events"];

export default function Watch() {
  const ap = { watched: true };
  const accounts = useListAccounts(ap, { query: { queryKey: getListAccountsQueryKey(ap) } });
  const np = { watchedOnly: true };
  const news = useListNews(np, { query: { queryKey: getListNewsQueryKey(np) } });
  const scan = useRunWatchListScan();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [signal, setSignal] = useState("");
  const byAcct = useMemo(() => {
    const m = new Map<number, NewsItem[]>();
    (news.data ?? []).forEach((n) => { if (!signal || n.signal.toLowerCase() === signal.toLowerCase()) m.set(n.accountId, [...(m.get(n.accountId) ?? []), n]); });
    return m;
  }, [news.data, signal]);

  const runScan = () => {
    scan.mutate(undefined, {
      onSuccess: (res) => {
        toast({ title: "Watch-list scan complete", description: res.message });
        qc.invalidateQueries({ queryKey: getListNewsQueryKey(np) });
        qc.invalidateQueries({ queryKey: getGetSystemSettingsQueryKey() });
      },
      onError: (err) => toast({ title: "Scan failed", description: errMsg(err), variant: "destructive" }),
    });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Shared"
        title="Watch list"
        sub="Competitors and accounts we keep an eye on across Patent, Hiring, Product, and Website change signals."
        actions={
          <Btn variant="soft" onClick={runScan} disabled={scan.isPending} data-testid="button-scan-watchlist">
            <Radar className="h-4 w-4" />
            {scan.isPending ? "Scanning signals…" : "Scan Patent / Hiring / Web"}
          </Btn>
        }
      />
      <div className="mb-4"><Seg value={signal} onChange={setSignal} testid="filter-signal" options={[{ value: "", label: "All signals" }, ...SIGNALS.map((s) => ({ value: s, label: s }))]} /></div>
      {accounts.isLoading ? <SkelRows n={4} /> : accounts.isError ? <ErrorBox message={errMsg(accounts.error)} onRetry={() => accounts.refetch()} /> : !accounts.data?.length ? (
        <Empty icon={<Eye className="h-5 w-5" />} title="Nothing on the watch list." body="Open any customer or competitor and press Watch." />
      ) : (
        <div className="es-stagger space-y-3">{accounts.data.map((a) => <WatchRow key={a.id} a={a} items={byAcct.get(a.id) ?? []} loading={news.isLoading} />)}</div>
      )}
    </div>
  );
}

function WatchRow({ a, items, loading }: { a: AccountSummary; items: NewsItem[]; loading: boolean }) {
  const [open, setOpen] = useState(false);
  const signals = Array.from(new Set(items.map((i) => i.signal)));
  const detail = useGetAccount(a.id, { query: { enabled: open, queryKey: getGetAccountQueryKey(a.id) } });
  const reading = items.find((i) => i.suggestedMove)?.suggestedMove;
  return (
    <section className="rounded-xl border border-slate-200 bg-white" data-testid={`card-watch-${a.id}`}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full flex-wrap items-center gap-2 p-4 text-left" data-testid={`button-expand-watch-${a.id}`}>
        <span className="text-sm font-extrabold text-slate-800">{a.name}</span>
        <Pill tone={a.kind === "competitor" ? "red" : "blue"} className="capitalize">{a.kind}</Pill>
        {signals.map((s) => <Pill key={s} tone="slate">{s}</Pill>)}
        <span className="ml-auto flex items-center gap-2 text-xs text-slate-400">{loading ? <Skel className="h-3 w-12" /> : `${items.length} items`}<ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /></span>
      </button>
      {open && (
        <div className="es-rise grid gap-4 border-t border-slate-100 p-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-3">
            <Suggestion label="What it may add up to">{reading ?? (items.length ? `${items.length} recent signal(s) across ${signals.join(", ")}. No pattern strong enough to call yet.` : "No signals found in the current window, so there's nothing to read into.")}</Suggestion>
            {items.length === 0 ? <p className="text-sm text-slate-500">No verified items found for this company.</p> : items.map((n) => <NewsCard key={n.id} n={n} compact />)}
          </div>
          <div>
            <div className="mb-1 text-xs text-slate-500">{a.about ?? "No About summary found."}</div>
            <Source name={a.aboutSourceName} url={a.aboutSourceUrl} date={a.aboutCheckedOn} />
            <div className="mb-2 mt-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><Presentation className="h-3.5 w-3.5" />What we've shown them</div>
            {detail.isLoading ? <Skel className="h-12" /> : !detail.data?.shownLogs.length ? <p className="text-sm text-slate-500">Nothing logged.</p> : (
              <ul className="space-y-2">{detail.data.shownLogs.map((s) => <li key={s.id} className="border-l-2 border-blue-200 pl-3 text-sm"><div className="text-[11px] text-slate-400">{day(s.shownOn)} · NDA: {s.ndaStatus}</div><div className="font-semibold text-slate-800">{s.what}</div></li>)}</ul>
            )}
            <Link href={`/customers/${a.id}`} className="mt-3 inline-block text-xs font-semibold text-blue-600 hover:underline">Open account</Link>
          </div>
        </div>
      )}
    </section>
  );
}
