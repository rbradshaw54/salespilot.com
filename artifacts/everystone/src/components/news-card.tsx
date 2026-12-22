import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useMarkNewsRead, useMarkNewsUnread, getGetTodayBriefingQueryKey, getListNewsQueryKey, type NewsItem } from "@workspace/api-client-react";
import { Eye, EyeOff } from "lucide-react";
import { Pill, Source, Suggestion, Btn } from "@/components/kit";
import { cn } from "@/lib/utils";

export function NewsCard({ n, compact }: { n: NewsItem; compact?: boolean }) {
  const read = useMarkNewsRead();
  const unread = useMarkNewsUnread();
  const qc = useQueryClient();
  const done = () => { qc.invalidateQueries({ queryKey: getGetTodayBriefingQueryKey() }); qc.invalidateQueries({ queryKey: getListNewsQueryKey() }); };
  const flip = () => (n.isRead ? unread : read).mutate({ id: n.id }, { onSuccess: done });
  return (
    <article className={cn("rounded-xl border bg-white p-4 transition-all", n.isRead ? "border-slate-200 opacity-75" : "border-slate-200 shadow-[0_1px_0_rgba(37,99,235,0.08)]")} data-testid={`card-news-${n.id}`}>
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <Link href={`/customers/${n.accountId}`} className="text-xs font-bold text-slate-800 hover:text-blue-700">{n.companyName}</Link>
        <Pill tone={n.companyKind === "competitor" ? "red" : "blue"}>{n.signal}</Pill>
        {n.newThisWeek && <Pill tone="yellow" dot>New this week</Pill>}
        <span className="ml-auto text-[11px] text-slate-400">{n.daysOld}d old</span>
      </div>
      <h3 className="text-[15px] font-bold leading-snug text-slate-800">{n.headline}</h3>
      {n.summary && !compact && <p className="mt-1 text-sm text-slate-600">{n.summary}</p>}
      <div className="mt-2 flex items-center justify-between gap-2">
        <Source name={n.sourceName} url={n.sourceUrl} date={n.publishedOn} />
        <Btn size="sm" variant="ghost" onClick={flip} data-testid={`button-read-${n.id}`}>{n.isRead ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}{n.isRead ? "Mark unread" : "Mark read"}</Btn>
      </div>
      {!compact && (n.suggestedMove || n.openingLine) && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {n.suggestedMove && <Suggestion label="Suggested move">{n.suggestedMove}</Suggestion>}
          {n.openingLine && <Suggestion label="Opening line">"{n.openingLine}"</Suggestion>}
        </div>
      )}
    </article>
  );
}
