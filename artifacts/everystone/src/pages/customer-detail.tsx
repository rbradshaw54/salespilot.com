import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAccount, useUpdateAccount, useRecordAccountNda, useRecordShownLog, useCheckAccountNews, useListUsers,
  getGetAccountQueryKey, getListUsersQueryKey, getListAccountsQueryKey, type UserProfile,
} from "@workspace/api-client-react";
import { ArrowLeft, RefreshCw, Lock, Users2, UserRound, Handshake, NotebookPen, Newspaper, Presentation, Send, Eye, Plus } from "lucide-react";
import { Panel, Pill, Btn, Empty, ErrorBox, Skel, SkelRows, Source, Modal, Field, Dot } from "@/components/kit";
import { NoteRow } from "@/components/note-row";
import { NewsCard } from "@/components/news-card";
import { EmailDrawer } from "@/components/email-drawer";
import { QuickNote } from "@/components/quick-note";
import { useToast } from "@/hooks/use-toast";
import { money, day, dateTime, ago, toneFor, forecastTone, errMsg, today } from "@/lib/fmt";

export default function CustomerDetail({ id, user }: { id: number; user: UserProfile }) {
  const isAdmin = user.role === "admin";
  const q = useGetAccount(id, { query: { enabled: !!id, queryKey: getGetAccountQueryKey(id) } });
  const users = useListUsers({ query: { enabled: isAdmin, queryKey: getListUsersQueryKey() } });
  const update = useUpdateAccount();
  const check = useCheckAccountNews();
  const nda = useRecordAccountNda();
  const shown = useRecordShownLog();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [emailFor, setEmailFor] = useState<number | null>(null);
  const [ndaOpen, setNdaOpen] = useState(false);
  const [shownOpen, setShownOpen] = useState(false);
  const [ndaF, setNdaF] = useState({ signedOn: today(), expiresOn: "" });
  const [shownF, setShownF] = useState({ shownOn: today(), what: "", attendees: "", ndaStatus: "covered" });
  const refresh = () => { qc.invalidateQueries({ queryKey: getGetAccountQueryKey(id) }); qc.invalidateQueries({ queryKey: getListAccountsQueryKey() }); };

  if (q.isLoading) return <div className="space-y-4"><Skel className="h-8 w-64" /><Skel className="h-28 w-full" /><SkelRows n={4} /></div>;
  if (q.isError || !q.data) return <ErrorBox message={errMsg(q.error, "We couldn't find that account.")} onRetry={() => q.refetch()} />;
  const { account: a, contacts, deals, notes, news, ndas, shownLogs, documentSends } = q.data;
  const openDeals = deals.filter((d) => !d.outcome);

  const setOwner = (field: "ownerId" | "coOwnerId", v: string) => update.mutate({ id, data: { [field]: v ? Number(v) : null, ...(field === "coOwnerId" ? { isEnterpriseShared: !!v } : {}) } }, {
    onSuccess: () => { toast({ title: "Ownership updated" }); refresh(); }, onError: (e) => toast({ title: "Not updated", description: errMsg(e), variant: "destructive" }),
  });

  return (
    <div className="space-y-6">
      <Link href="/customers" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-700" data-testid="link-back"><ArrowLeft className="h-3.5 w-3.5" />Customers</Link>
      <div className="es-rise flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Dot tone={toneFor(a.staleness)} title={a.staleness} />
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-800" data-testid="text-account-name">{a.name}</h1>
            <Pill tone="slate" className="capitalize">{a.kind}</Pill>
            {a.hasNda ? <Pill tone="green"><Lock className="h-3 w-3" />NDA on file</Pill> : <Pill tone="yellow">No NDA</Pill>}
            {a.isEnterpriseShared && <Pill tone="blue"><Users2 className="h-3 w-3" />Enterprise shared</Pill>}
            {a.watched && <Pill tone="blue"><Eye className="h-3 w-3" />Watched</Pill>}
          </div>
          <div className="mt-1 text-sm text-slate-500">{a.marketSegment ?? "No segment"} · last update {ago(a.lastUpdate)}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="outline" onClick={() => update.mutate({ id, data: { watched: !a.watched } }, { onSuccess: refresh })} data-testid="button-toggle-watch"><Eye className="h-4 w-4" />{a.watched ? "Unwatch" : "Watch"}</Btn>
          <Btn variant="soft" disabled={check.isPending} data-testid="button-check-news" onClick={() => check.mutate({ id }, {
            onSuccess: (r) => { toast({ title: r.itemsFound ? `${r.itemsFound} new item(s) found` : "Nothing new found", description: `${r.message} Searched "${r.searchQueryUsed}" at ${dateTime(r.checkedAt)}.` }); refresh(); },
            onError: (e) => toast({ title: "Check failed", description: errMsg(e), variant: "destructive" }) })}>
            <RefreshCw className={`h-4 w-4 ${check.isPending ? "animate-spin" : ""}`} />{check.isPending ? "Checking…" : "Check now"}</Btn>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Open</div><div className="es-num text-xl font-extrabold text-slate-800">{money(a.totalOpenAmount)}</div><div className="text-xs text-slate-400">{a.openDealsCount} open deals</div></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Commit</div><div className="es-num text-xl font-extrabold text-emerald-700">{money(a.committedAmount)}</div></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Ownership</div>
          {isAdmin ? (
            <div className="mt-1 grid gap-1.5">
              <select className="es-field !py-1 text-xs" value={a.ownerId ?? ""} onChange={(e) => setOwner("ownerId", e.target.value)} data-testid="select-owner"><option value="">Unassigned</option>{users.data?.users.map((u) => <option key={u.id} value={u.id}>Owner: {u.displayName}</option>)}</select>
              <select className="es-field !py-1 text-xs" value={a.coOwnerId ?? ""} onChange={(e) => setOwner("coOwnerId", e.target.value)} data-testid="select-coowner"><option value="">No enterprise co-owner</option>{users.data?.users.filter((u) => u.id !== a.ownerId).map((u) => <option key={u.id} value={u.id}>Co-owner: {u.displayName}</option>)}</select>
            </div>
          ) : (
            <div className="mt-1 text-sm"><b className="text-slate-800">{a.ownerName ?? "Unassigned"}</b>{a.coOwnerName && <div className="text-xs text-slate-500">Enterprise co-owner: {a.coOwnerName}</div>}</div>
          )}
        </div>
      </div>

      <Panel title="About" icon={<Newspaper className="h-4 w-4" />}>
        {a.about ? <p className="text-sm leading-relaxed text-slate-700" data-testid="text-about">{a.about}</p> : <p className="text-sm text-slate-500">No verified About summary found yet.</p>}
        <div className="mt-2"><Source name={a.aboutSourceName} url={a.aboutSourceUrl} date={a.aboutCheckedOn} label="Verified from" /></div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Panel title="Deals" icon={<Handshake className="h-4 w-4" />} right={<Link href="/deals" className="text-xs font-semibold text-blue-600 hover:underline">Pipeline</Link>} pad={false}>
            {deals.length === 0 ? <div className="p-4"><Empty icon={<Handshake className="h-5 w-5" />} title="No deals yet." /></div> : (
              <ul className="divide-y divide-slate-100">{deals.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid={`row-deal-${d.id}`}>
                  <div className="min-w-0 flex-1"><div className="text-sm font-bold text-slate-800">{d.name}</div><div className="text-xs text-slate-500">{d.stageName}{d.closingDate ? ` · closes ${day(d.closingDate)}` : ""}</div>
                    <div className="mt-1.5 h-1 w-40 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${d.progressPct}%` }} /></div></div>
                  <Pill tone={d.outcome ? toneFor(d.outcome) : forecastTone(d.forecastCategory)}>{d.outcome ?? d.forecastCategory}</Pill>
                  <span className="es-num w-24 text-right text-sm font-bold text-slate-800">{money(d.amount)}</span>
                </li>))}</ul>
            )}
            {openDeals.length > 0 && <div className="border-t border-slate-100 px-4 py-2 text-right text-xs text-slate-500">Open total <b className="es-num text-slate-800">{money(openDeals.reduce((s, d) => s + d.amount, 0))}</b></div>}
          </Panel>

          <Panel title="Notes" icon={<NotebookPen className="h-4 w-4" />} right={<span className="text-[11px] text-slate-400">append-only</span>}>
            <div className="mb-4"><QuickNote /></div>
            {notes.length === 0 ? <Empty icon={<NotebookPen className="h-5 w-5" />} title="No conversations logged." /> : <div className="space-y-2">{notes.map((n) => <NoteRow key={n.id} n={n} onEmail={setEmailFor} showAccount={false} />)}</div>}
          </Panel>

          <Panel title="Recent news" icon={<Newspaper className="h-4 w-4" />}>
            {news.length === 0 ? <Empty icon={<Newspaper className="h-5 w-5" />} title="No verified news found." body="Try Check now to search on demand." /> : <div className="space-y-3">{news.map((n) => <NewsCard key={n.id} n={n} />)}</div>}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Contacts" icon={<UserRound className="h-4 w-4" />} right={<Link href="/contacts" className="text-xs font-semibold text-blue-600 hover:underline">All</Link>} pad={false}>
            {contacts.length === 0 ? <div className="p-4 text-sm text-slate-500">No contacts yet.</div> : (
              <ul className="divide-y divide-slate-100">{contacts.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2.5" data-testid={`row-contact-${c.id}`}>
                  <Dot tone={toneFor(c.contactFreshness)} title={`${c.daysSinceContact ?? "?"} days since contact`} />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-slate-800">{c.name}</div><div className="truncate text-xs text-slate-500">{c.title ?? "—"}{c.email ? ` · ${c.email}` : ""}</div></div>
                  <Pill tone={toneFor(c.status)}>{c.status}</Pill>
                </li>))}</ul>
            )}
          </Panel>

          <Panel title="NDA records" icon={<Lock className="h-4 w-4" />} right={<Btn size="sm" variant="soft" onClick={() => setNdaOpen(true)} data-testid="button-record-nda"><Plus className="h-3.5 w-3.5" />Record NDA</Btn>}>
            {ndas.length === 0 ? <p className="text-sm text-slate-500">No NDA on file. Some documents can't be sent until one is recorded.</p> : (
              <ul className="space-y-2">{ndas.map((r) => <li key={r.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm"><b className="text-slate-800">Signed {day(r.signedOn)}</b><span className="text-slate-500">{r.expiresOn ? ` · expires ${day(r.expiresOn)}` : " · no expiry"}</span><div className="text-xs text-slate-400">Recorded by {r.markedByName ?? "—"}</div></li>)}</ul>
            )}
          </Panel>

          <Panel title="What we've shown" icon={<Presentation className="h-4 w-4" />} right={<Btn size="sm" variant="soft" onClick={() => setShownOpen(true)} data-testid="button-log-shown"><Plus className="h-3.5 w-3.5" />Log what was shown</Btn>}>
            {shownLogs.length === 0 ? <p className="text-sm text-slate-500">Nothing logged yet.</p> : (
              <ul className="space-y-2">{shownLogs.map((s) => <li key={s.id} className="border-l-2 border-blue-200 pl-3"><div className="text-xs text-slate-400">{day(s.shownOn)} · {s.loggedByName ?? "—"}</div><div className="text-sm font-semibold text-slate-800">{s.what}</div><div className="text-xs text-slate-500">{s.attendees ? `With ${s.attendees} · ` : ""}NDA: {s.ndaStatus}</div></li>)}</ul>
            )}
          </Panel>

          <Panel title="Documents sent" icon={<Send className="h-4 w-4" />}>
            {documentSends.length === 0 ? <p className="text-sm text-slate-500">No documents sent yet.</p> : (
              <ul className="space-y-2">{documentSends.map((s) => <li key={s.id} className="text-sm"><b className="text-slate-800">{s.documentName}</b> <span className="text-slate-400">{s.versionLabel}</span><div className="text-xs text-slate-500">{day(s.sentAt)}{s.contactName ? ` to ${s.contactName}` : ""} · by {s.sentByName ?? "—"}</div></li>)}</ul>
            )}
          </Panel>
        </div>
      </div>

      <Modal open={ndaOpen} onOpenChange={setNdaOpen} title="Record an NDA">
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); nda.mutate({ id, data: { signedOn: ndaF.signedOn, expiresOn: ndaF.expiresOn || null } }, {
          onSuccess: () => { toast({ title: "NDA recorded" }); setNdaOpen(false); refresh(); }, onError: (x) => toast({ title: "Not saved", description: errMsg(x), variant: "destructive" }) }); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Signed on"><input type="date" required className="es-field" value={ndaF.signedOn} onChange={(e) => setNdaF({ ...ndaF, signedOn: e.target.value })} data-testid="input-nda-signed" /></Field>
            <Field label="Expires on (optional)"><input type="date" className="es-field" value={ndaF.expiresOn} onChange={(e) => setNdaF({ ...ndaF, expiresOn: e.target.value })} data-testid="input-nda-expires" /></Field>
          </div>
          <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={() => setNdaOpen(false)}>Cancel</Btn><Btn type="submit" disabled={nda.isPending} data-testid="button-submit-nda">Save NDA</Btn></div>
        </form>
      </Modal>

      <Modal open={shownOpen} onOpenChange={setShownOpen} title="Log what was shown">
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); shown.mutate({ id, data: { shownOn: shownF.shownOn, what: shownF.what, attendees: shownF.attendees || undefined, ndaStatus: shownF.ndaStatus } }, {
          onSuccess: () => { toast({ title: "Logged" }); setShownOpen(false); setShownF({ ...shownF, what: "", attendees: "" }); refresh(); }, onError: (x) => toast({ title: "Not saved", description: errMsg(x), variant: "destructive" }) }); }}>
          <Field label="What was shown"><input required className="es-field" placeholder="Now! live dashboard, Xense CBRS sensor demo…" value={shownF.what} onChange={(e) => setShownF({ ...shownF, what: e.target.value })} data-testid="input-shown-what" /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date"><input type="date" className="es-field" value={shownF.shownOn} onChange={(e) => setShownF({ ...shownF, shownOn: e.target.value })} data-testid="input-shown-date" /></Field>
            <Field label="NDA status"><select className="es-field" value={shownF.ndaStatus} onChange={(e) => setShownF({ ...shownF, ndaStatus: e.target.value })} data-testid="select-shown-nda"><option value="covered">Covered by NDA</option><option value="public">Public info only</option><option value="none">No NDA</option></select></Field>
          </div>
          <Field label="Attendees"><input className="es-field" value={shownF.attendees} onChange={(e) => setShownF({ ...shownF, attendees: e.target.value })} data-testid="input-shown-attendees" /></Field>
          <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={() => setShownOpen(false)}>Cancel</Btn><Btn type="submit" disabled={shown.isPending} data-testid="button-submit-shown">Save</Btn></div>
        </form>
      </Modal>

      <EmailDrawer noteId={emailFor} onClose={() => setEmailFor(null)} />
    </div>
  );
}
