import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useListAccounts, useCreateAccount, useListUsers, getListAccountsQueryKey, getListUsersQueryKey, type UserProfile } from "@workspace/api-client-react";
import { Building2, Plus, Search, Lock, Users2 } from "lucide-react";
import { PageHeader, Empty, ErrorBox, SkelRows, Btn, Pill, Dot, Modal, Field, Seg } from "@/components/kit";
import { useToast } from "@/hooks/use-toast";
import { money, ago, toneFor, errMsg } from "@/lib/fmt";

export default function Customers({ user }: { user: UserProfile }) {
  const isAdmin = user.role === "admin";
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("customer");
  const [owner, setOwner] = useState("");
  const [open, setOpen] = useState(false);
  const params = { ...(kind ? { kind } : {}), ...(search ? { search } : {}), ...(owner ? { ownerId: Number(owner) } : {}) };
  const q = useListAccounts(params, { query: { queryKey: getListAccountsQueryKey(params) } });
  const users = useListUsers({ query: { enabled: isAdmin, queryKey: getListUsersQueryKey() } });
  const totalOpen = (q.data ?? []).reduce((s, a) => s + a.totalOpenAmount, 0);
  const totalCommit = (q.data ?? []).reduce((s, a) => s + a.committedAmount, 0);

  return (
    <div>
      <PageHeader eyebrow={isAdmin ? "All accounts" : "Your accounts"} title="Customers"
        sub={isAdmin ? "Every account across the team." : "Accounts you own, plus enterprise accounts you co-own."}
        actions={<Btn onClick={() => setOpen(true)} data-testid="button-add-customer"><Plus className="h-4 w-4" />Add customer</Btn>} />
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="es-field !pl-9" placeholder="Search accounts…" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-customers" /></div>
        <Seg value={kind} onChange={setKind} testid="filter-kind" options={[{ value: "customer", label: "Customers" }, { value: "prospect", label: "Prospects" }, { value: "competitor", label: "Competitors" }, { value: "", label: "All" }]} />
        {isAdmin && (
          <select className="es-field lg:!w-48" value={owner} onChange={(e) => setOwner(e.target.value)} data-testid="select-rep-filter">
            <option value="">All reps</option>
            {users.data?.users.map((u) => <option key={u.id} value={u.id}>{u.displayName}</option>)}
          </select>
        )}
      </div>
      {q.data && q.data.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-500"><span>{q.data.length} accounts</span><span>Open: <b className="es-num text-slate-800">{money(totalOpen)}</b></span><span>Commit: <b className="es-num text-emerald-700">{money(totalCommit)}</b></span></div>
      )}
      {q.isLoading ? <SkelRows n={6} /> : q.isError ? <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} /> : !q.data?.length ? (
        <Empty icon={<Building2 className="h-5 w-5" />} title="No accounts here yet." body="Add your first customer to start filing notes against it." action={<Btn onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add customer</Btn>} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="hidden grid-cols-[1fr_160px_110px_110px_120px] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 md:grid"><span>Account</span><span>Owner</span><span className="text-right">Open</span><span className="text-right">Commit</span><span className="text-right">Last update</span></div>
          <div className="es-stagger divide-y divide-slate-100">
            {q.data.map((a) => (
              <Link key={a.id} href={`/customers/${a.id}`} className="grid grid-cols-1 gap-1 px-4 py-3 transition-colors hover:bg-blue-50/40 md:grid-cols-[1fr_160px_110px_110px_120px] md:items-center md:gap-3" data-testid={`row-account-${a.id}`}>
                <span className="flex min-w-0 items-center gap-2.5">
                  <Dot tone={toneFor(a.staleness)} title={`Staleness: ${a.staleness}`} />
                  <span className="truncate text-sm font-bold text-slate-800">{a.name}</span>
                  {a.hasNda && <Pill tone="green"><Lock className="h-3 w-3" />NDA</Pill>}
                  {a.isEnterpriseShared && <Pill tone="blue"><Users2 className="h-3 w-3" />Enterprise</Pill>}
                  {a.marketSegment && <span className="hidden truncate text-xs text-slate-400 xl:inline">{a.marketSegment}</span>}
                </span>
                <span className="truncate text-xs text-slate-600">{a.ownerName ?? "Unassigned"}{a.coOwnerName && <span className="text-slate-400"> + {a.coOwnerName}</span>}</span>
                <span className="es-num text-sm font-semibold text-slate-800 md:text-right">{money(a.totalOpenAmount)} <span className="text-xs font-normal text-slate-400">({a.openDealsCount})</span></span>
                <span className="es-num text-sm font-semibold text-emerald-700 md:text-right">{money(a.committedAmount)}</span>
                <span className="text-xs text-slate-500 md:text-right">{ago(a.lastUpdate)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
      <AddAccount open={open} onOpenChange={setOpen} user={user} users={users.data?.users} />
    </div>
  );
}

function AddAccount({ open, onOpenChange, user, users }: { open: boolean; onOpenChange: (o: boolean) => void; user: UserProfile; users?: UserProfile[] }) {
  const blank = { name: "", kind: "customer", marketSegment: "", ownerId: String(user.id), searchQuery: "", watched: false };
  const [f, setF] = useState(blank);
  const create = useCreateAccount();
  const qc = useQueryClient();
  const { toast } = useToast();
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Add a customer" description="We'll look for a verified About summary and news on the next run.">
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate({ data: { name: f.name, kind: f.kind, marketSegment: f.marketSegment || undefined, ownerId: Number(f.ownerId), searchQuery: f.searchQuery || undefined, watched: f.watched } }, {
        onSuccess: () => { toast({ title: `${f.name} added` }); qc.invalidateQueries({ queryKey: getListAccountsQueryKey() }); setF(blank); onOpenChange(false); },
        onError: (x) => toast({ title: "Not added", description: errMsg(x), variant: "destructive" }) }); }}>
        <Field label="Company name"><input required className="es-field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="input-account-name" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type"><select className="es-field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} data-testid="select-account-kind"><option value="customer">Customer</option><option value="prospect">Prospect</option><option value="competitor">Competitor</option></select></Field>
          <Field label="Market segment"><input className="es-field" placeholder="Ports, Stadiums, Manufacturing…" value={f.marketSegment} onChange={(e) => setF({ ...f, marketSegment: e.target.value })} data-testid="input-account-segment" /></Field>
        </div>
        {users && <Field label="Owner"><select className="es-field" value={f.ownerId} onChange={(e) => setF({ ...f, ownerId: e.target.value })} data-testid="select-account-owner">{users.map((u) => <option key={u.id} value={u.id}>{u.displayName}</option>)}</select></Field>}
        <Field label="News search phrase" hint="Optional. What to search for when checking news."><input className="es-field" value={f.searchQuery} onChange={(e) => setF({ ...f, searchQuery: e.target.value })} data-testid="input-account-search" /></Field>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={f.watched} onChange={(e) => setF({ ...f, watched: e.target.checked })} data-testid="checkbox-account-watched" />Add to watch list</label>
        <div className="flex justify-end gap-2 pt-2"><Btn type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Btn><Btn type="submit" disabled={create.isPending} data-testid="button-submit-account">{create.isPending ? "Adding…" : "Add customer"}</Btn></div>
      </form>
    </Modal>
  );
}
