import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTodayBriefing, useUpdateAccount, getGetTodayBriefingQueryKey, getListAccountsQueryKey, type UserProfile,
} from "@workspace/api-client-react";
import { CalendarClock, Newspaper, Building2, Swords, ChevronDown, Check, Mail, Plus, X, Archive, Radar } from "lucide-react";
import { QuickNote } from "@/components/quick-note";
import { EmailDrawer } from "@/components/email-drawer";
import { useToggleDone } from "@/components/note-row";
import { NewsCard } from "@/components/news-card";
import { Panel, Empty, ErrorBox, SkelRows, Skel, Btn, Pill, Source } from "@/components/kit";
import { dateTime, day, today as todayStr, errMsg } from "@/lib/fmt";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function Today({ user }: { user: UserProfile }) {
  const q = useGetTodayBriefing(undefined, { query: { queryKey: getGetTodayBriefingQueryKey() } });
  const [emailFor, setEmailFor] = useState<number | null>(null);
  const [archOpen, setArchOpen] = useState(false);
  const { toggle, pending } = useToggleDone();
  const update = useUpdateAccount();
  const qc = useQueryClient();
  const { toast } = useToast();
  const b = q.data;

  const prospect = (id: number, add: boolean) => update.mutate(
    { id, data: add ? { kind: "customer", ownerId: user.id } : { dismissedAt: new Date().toISOString() } },
    { onSuccess: () => { toast({ title: add ? "Added to your customers" : "Dismissed" }); qc.invalidateQueries({ queryKey: getGetTodayBriefingQueryKey() }); qc.invalidateQueries({ queryKey: getListAccountsQueryKey() }); },
      onError: (e) => toast({ title: "Didn't work", description: errMsg(e), variant: "destructive" }) },
  );

  return (
    <div className="space-y-6">
      <div className="es-rise">
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-600">{day(todayStr())}</div>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-800 sm:text-4xl" data-testid="text-greeting">{b?.greeting ?? `Morning, ${user.displayName.split(" ")[0]}.`}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Radar className="h-3.5 w-3.5 text-blue-600" />
          {q.isLoading ? <Skel className="h-3 w-40" /> : <>Last news run: <b className="text-slate-700" data-testid="text-last-run">{b?.lastNewsRunAt ? dateTime(b.lastNewsRunAt) : "not run yet"}</b><Pill tone={b?.lastNewsRunStatus === "ok" || b?.lastNewsRunStatus === "success" ? "green" : "slate"}>{b?.lastNewsRunStatus ?? "—"}</Pill></>}
        </div>
      </div>

      <QuickNote big />

      {q.isError && <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} />}

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-6">
          <Panel title="Act on" icon={<CalendarClock className="h-4 w-4" />} right={b && <span className="text-xs text-slate-400">{b.followups.length} open</span>} pad={false}>
            {q.isLoading ? <div className="p-4"><SkelRows n={3} /></div> : !b?.followups.length ? (
              <div className="p-4"><Empty icon={<Check className="h-5 w-5" />} title="Nothing waiting on you." body="Follow-ups from your notes show up here when they come due." /></div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {b.followups.map((n) => (
                  <li key={n.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center" data-testid={`row-followup-${n.id}`}>
                    <span className={cn("h-full w-1 self-stretch rounded-full max-sm:hidden", n.followupOverdue ? "bg-rose-500" : "bg-amber-400")} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><Link href={`/customers/${n.accountId}`} className="text-sm font-bold text-slate-800 hover:text-blue-700">{n.accountName}</Link>{n.contactName && <span className="text-xs text-slate-500">· {n.contactName}</span>}
                        <Pill tone={n.followupOverdue ? "red" : "yellow"}>{n.followupOverdue ? "Overdue" : "Due"} {n.nextStepDue ? day(n.nextStepDue) : ""}</Pill></div>
                      <div className="mt-0.5 text-sm text-slate-700">{n.nextStep}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <Btn size="sm" variant="soft" onClick={() => setEmailFor(n.id)} data-testid={`button-email-${n.id}`}><Mail className="h-3.5 w-3.5" />Write the email</Btn>
                      <Btn size="sm" variant="outline" disabled={pending} onClick={() => toggle(n.id, true)} data-testid={`button-done-${n.id}`}><Check className="h-3.5 w-3.5" />Done</Btn>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Your customers in the news" icon={<Newspaper className="h-4 w-4" />} right={<span className="text-xs text-slate-400">last 30 days</span>}>
            {q.isLoading ? <SkelRows n={2} /> : !b?.customerNews.length ? (
              <Empty icon={<Newspaper className="h-5 w-5" />} title="No verified customer news this month." body="Nothing with a source we could confirm. We'll keep checking." />
            ) : <div className="es-stagger space-y-3">{b.customerNews.map((n) => <NewsCard key={n.id} n={n} />)}</div>}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="New companies to consider" icon={<Building2 className="h-4 w-4" />} pad={false}>
            {q.isLoading ? <div className="p-4"><SkelRows n={2} /></div> : !b?.prospects.length ? (
              <div className="p-4"><Empty icon={<Building2 className="h-5 w-5" />} title="No new prospects right now." /></div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {b.prospects.map((p) => (
                  <li key={p.id} className="p-4" data-testid={`row-prospect-${p.id}`}>
                    <div className="flex items-start justify-between gap-2"><div className="text-sm font-bold text-slate-800">{p.name}</div>{p.marketSegment && <Pill tone="blue">{p.marketSegment}</Pill>}</div>
                    {p.suggestedBecause && <p className="mt-1 text-xs text-slate-600"><span className="font-semibold text-blue-700">Suggested because:</span> {p.suggestedBecause}</p>}
                    {p.about ? <p className="mt-1 text-xs text-slate-500">{p.about}</p> : null}
                    <div className="mt-1"><Source name={p.aboutSourceName} url={p.aboutSourceUrl} date={p.aboutCheckedOn} /></div>
                    <div className="mt-2 flex gap-1.5">
                      <Btn size="sm" onClick={() => prospect(p.id, true)} disabled={update.isPending} data-testid={`button-add-prospect-${p.id}`}><Plus className="h-3.5 w-3.5" />Add to my customers</Btn>
                      <Btn size="sm" variant="ghost" onClick={() => prospect(p.id, false)} disabled={update.isPending} data-testid={`button-dismiss-prospect-${p.id}`}><X className="h-3.5 w-3.5" />Not for us</Btn>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Competitors & industry" icon={<Swords className="h-4 w-4" />} right={<Link href="/compare" className="text-xs font-semibold text-blue-600 hover:underline">Compare</Link>}>
            {q.isLoading ? <SkelRows n={2} /> : !b?.competitorNews.length ? (
              <Empty icon={<Swords className="h-5 w-5" />} title="Quiet on the competitor front." body="No verified competitor or industry items found." />
            ) : <div className="space-y-3">{b.competitorNews.map((n) => <NewsCard key={n.id} n={n} compact />)}</div>}
          </Panel>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <button onClick={() => setArchOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3 text-left" data-testid="button-toggle-archive">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-800"><Archive className="h-4 w-4 text-slate-400" />News archive <span className="font-normal text-slate-400">({b?.archivedNews.length ?? 0})</span></span>
          <ChevronDown className={cn("h-4 w-4 text-slate-400 transition-transform", archOpen && "rotate-180")} />
        </button>
        {archOpen && (
          <div className="es-rise grid gap-3 border-t border-slate-100 p-4 md:grid-cols-2">
            {!b?.archivedNews.length ? <p className="text-sm text-slate-500">The archive is empty.</p> : b.archivedNews.map((n) => <NewsCard key={n.id} n={n} compact />)}
          </div>
        )}
      </section>

      <EmailDrawer noteId={emailFor} onClose={() => setEmailFor(null)} />
    </div>
  );
}
