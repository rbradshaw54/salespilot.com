import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAdminRollup,
  useListUsers,
  useCreateUser,
  useUpdateUser,
  useUpdateAccount,
  useGetSystemSettings,
  useUpdateSystemSettings,
  useRunOvernightScout,
  getGetAdminRollupQueryKey,
  getListUsersQueryKey,
  getGetSystemSettingsQueryKey,
  getGetPublicStatsQueryKey,
  getGetTodayBriefingQueryKey,
  getGetCurrentUserQueryKey,
  type UserProfile,
} from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { BarChart3, Users2, Lock, UserPlus, UserRoundPen, Layers, Building2, Globe2, Radar, CheckCircle2, ShieldAlert } from "lucide-react";
import { PageHeader, Panel, Stat, ErrorBox, Skel, Pill, Dot, Btn, Modal, Field, PasswordInput } from "@/components/kit";
import { useToast } from "@/hooks/use-toast";
import { money, compactMoney, ago, dateTime, toneFor, errMsg } from "@/lib/fmt";

export default function Admin() {
  const [rep, setRep] = useState("");
  const params = rep ? { repId: Number(rep) } : undefined;
  const q = useGetAdminRollup(params, { query: { queryKey: getGetAdminRollupQueryKey(params) } });
  const users = useListUsers({ query: { queryKey: getListUsersQueryKey() } });
  const updUser = useUpdateUser();
  const updAcct = useUpdateAccount();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [userDialog, setUserDialog] = useState<
    { mode: "create" } | { mode: "edit"; user: UserProfile } | null
  >(null);
  const r = q.data;
  const s = r?.summary;
  const reps = users.data?.users ?? [];
  const refresh = () => {
    qc.invalidateQueries({ queryKey: getGetAdminRollupQueryKey() });
    qc.invalidateQueries({ queryKey: getListUsersQueryKey() });
    qc.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
  };
  const reassign = (id: number, field: "ownerId" | "coOwnerId", v: string) => updAcct.mutate({ id, data: { [field]: v ? Number(v) : null, ...(field === "coOwnerId" ? { isEnterpriseShared: !!v } : {}) } }, {
    onSuccess: () => { toast({ title: "Reassigned" }); refresh(); }, onError: (e) => toast({ title: "Not reassigned", description: errMsg(e), variant: "destructive" }) });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" title="Monthly Roll-Up" sub="Accounts, deal status, and sales across the team. Dollar totals by forecast category only."
        actions={<select className="es-field !w-52" value={rep} onChange={(e) => setRep(e.target.value)} data-testid="select-rollup-rep"><option value="">Whole team</option>{reps.map((u) => <option key={u.id} value={u.id}>{u.displayName}</option>)}</select>} />
      {q.isError && <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} />}
      {q.isLoading || !s ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <Skel key={i} className="h-24" />)}</div> : (
        <div className="es-stagger grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Commit" value={money(s.commitAmount)} tone="green" />
          <Stat label="Best Case" value={money(s.bestCaseAmount)} tone="blue" />
          <Stat label="Pipeline" value={money(s.pipelineAmount)} tone="yellow" />
          <Stat label="Open" value={money(s.openPipelineAmount)} tone="slate" sub={`${s.openDealsCount} open deals`} />
          <Stat label="Won" value={money(s.wonThisMonthAmount)} tone="green" sub={`this month · ${compactMoney(s.wonYtdAmount)} YTD`} />
        </div>
      )}
      {s && (
        <div className="space-y-2.5">
          {/* X1: 3-Band Close Readiness Strip (Zero Weighted Pipeline Math) */}
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-3" data-testid="panel-close-readiness">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Verified Commit (4/4 gates + active buyer)</div>
                <div className="es-num text-base font-extrabold text-emerald-700">{money(s.verifiedCommitAmount ?? 0)} <span className="text-xs font-normal text-slate-400">({s.verifiedCommitCount ?? 0} deals)</span></div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Unverified Commit (missing gates / quiet buyer)</div>
                <div className="es-num text-base font-extrabold text-amber-700">{money(s.unverifiedCommitAmount ?? 0)}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Best Case Upside</div>
                <div className="es-num text-base font-extrabold text-blue-700">{money(s.bestCaseAmount)} <span className="text-xs font-normal text-slate-400">· {s.bestCaseBlockersCount ?? 0} named blockers</span></div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <Pill tone="blue">{s.totalAccounts} accounts</Pill><Pill tone="blue">{s.enterpriseSharedAccounts} enterprise shared</Pill>
            <Pill tone={s.overdueFollowupsCount ? "red" : "green"}>{s.overdueFollowupsCount} overdue follow-ups</Pill>
            <Pill tone={s.staleAccountsCount ? "yellow" : "green"}>{s.staleAccountsCount} stale accounts</Pill>
            <Pill tone="slate">{s.activeRepsCount} / {s.repSeatLimit} reps active</Pill>
          </div>
        </div>
      )}

      <Panel title="Month by month" icon={<BarChart3 className="h-4 w-4" />}>
        {q.isLoading ? <Skel className="h-72" /> : !r?.monthlySales.length ? <p className="text-sm text-slate-500">No monthly history yet.</p> : (
          <>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={r.monthlySales} margin={{ left: 8, right: 8, top: 8 }}>
                  <CartesianGrid stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => compactMoney(v)} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip formatter={(v: number) => money(v)} cursor={{ fill: "#f1f5f9" }} contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontFamily: "Figtree" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="wonAmount" name="Won" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="newOpenAmount" name="New open" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="lostAmount" name="Lost" fill="#e11d48" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500"><th className="py-2">Month</th><th className="text-right">Won</th><th className="text-right">New open</th><th className="text-right">Lost</th><th className="text-right">Active accounts</th></tr></thead>
                <tbody className="es-num">{r.monthlySales.map((m) => (
                  <tr key={m.month} className="border-b border-slate-100 last:border-0"><td className="py-2 font-semibold text-slate-800">{m.monthLabel}</td>
                    <td className="text-right text-emerald-700">{money(m.wonAmount)} <span className="text-xs text-slate-400">({m.wonCount})</span></td>
                    <td className="text-right text-blue-700">{money(m.newOpenAmount)} <span className="text-xs text-slate-400">({m.newOpenCount})</span></td>
                    <td className="text-right text-rose-700">{money(m.lostAmount)} <span className="text-xs text-slate-400">({m.lostCount})</span></td>
                    <td className="text-right text-slate-700">{m.activeAccountsCount}</td></tr>))}</tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Panel title="By stage" icon={<Layers className="h-4 w-4" />}>
          {q.isLoading ? <Skel className="h-48" /> : (
            <ul className="space-y-3">{r?.byStage.map((st) => (
              <li key={st.stageId}>
                <div className="flex items-baseline justify-between text-sm"><span className="font-semibold text-slate-800">{st.stageName}{st.outcome && <Pill tone={toneFor(st.outcome)} className="ml-1.5">{st.outcome}</Pill>}</span><span className="es-num font-bold text-slate-800">{money(st.totalAmount)} <span className="text-xs font-normal text-slate-400">· {st.dealCount}</span></span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${st.progressPct}%` }} /></div>
              </li>))}</ul>
          )}
        </Panel>
        <Panel title="By rep" icon={<Users2 className="h-4 w-4" />} pad={false}>
          {q.isLoading ? <div className="p-4"><Skel className="h-48" /></div> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm">
              <thead><tr className="border-b border-slate-100 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500"><th className="px-4 py-2">Rep</th><th className="text-right">Accounts</th><th className="text-right">Open</th><th className="text-right">Commit</th><th className="text-right">Won</th><th className="text-right">Overdue</th><th className="px-4 text-right">Last note</th></tr></thead>
              <tbody className="es-num">{r?.byRep.map((x) => (
                <tr key={x.userId} className="border-b border-slate-100 last:border-0" data-testid={`row-rep-${x.userId}`}>
                  <td className="px-4 py-2.5"><div className="font-bold text-slate-800">{x.displayName}</div><div className="text-xs text-slate-400">{x.territory ?? "—"}</div></td>
                  <td className="text-right">{x.accountsCount}{x.sharedAccountsCount > 0 && <span className="text-xs text-blue-600"> +{x.sharedAccountsCount}</span>}</td>
                  <td className="text-right">{money(x.openAmount)}</td><td className="text-right text-emerald-700">{money(x.commitAmount)}</td><td className="text-right font-semibold">{money(x.wonAmount)}</td>
                  <td className="text-right">{x.overdueFollowupsCount ? <Pill tone="red">{x.overdueFollowupsCount}</Pill> : <span className="text-slate-400">0</span>}</td>
                  <td className="px-4 text-right text-xs text-slate-500">{ago(x.lastNoteAt)}</td>
                </tr>))}</tbody></table></div>
          )}
        </Panel>
      </div>

      <Panel title="Account status" icon={<Building2 className="h-4 w-4" />} pad={false}>
        {q.isLoading ? <div className="p-4"><Skel className="h-48" /></div> : (
          <div className="max-h-[520px] overflow-auto"><table className="w-full min-w-[900px] text-sm">
            <thead className="sticky top-0 bg-slate-50"><tr className="border-b border-slate-100 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500"><th className="px-4 py-2">Account</th><th>Owner</th><th>Enterprise co-owner</th><th className="text-right">Open</th><th className="text-right">Commit</th><th className="text-right">Won</th><th className="px-4 text-right">Last activity</th></tr></thead>
            <tbody className="es-num">{r?.accountStatusRollup.map((a) => (
              <tr key={a.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60" data-testid={`row-rollup-account-${a.id}`}>
                <td className="px-4 py-2"><div className="flex items-center gap-2"><Dot tone={toneFor(a.staleness)} title={a.staleness} /><Link href={`/customers/${a.id}`} className="font-bold text-slate-800 hover:text-blue-700">{a.name}</Link>{a.hasNda && <Pill tone="green"><Lock className="h-3 w-3" />NDA</Pill>}{a.isEnterpriseShared && <Pill tone="blue">Enterprise</Pill>}</div><div className="pl-[18px] text-xs text-slate-400">{a.marketSegment ?? ""}</div></td>
                <td><select className="es-field !w-36 !py-1 text-xs" value={a.ownerId ?? ""} onChange={(e) => reassign(a.id, "ownerId", e.target.value)} data-testid={`select-owner-${a.id}`}><option value="">Unassigned</option>{reps.map((u) => <option key={u.id} value={u.id}>{u.displayName}</option>)}</select></td>
                <td><select className="es-field !w-36 !py-1 text-xs" value={a.coOwnerId ?? ""} onChange={(e) => reassign(a.id, "coOwnerId", e.target.value)} data-testid={`select-coowner-${a.id}`}><option value="">None</option>{reps.filter((u) => u.id !== a.ownerId).map((u) => <option key={u.id} value={u.id}>{u.displayName}</option>)}</select></td>
                <td className="text-right">{money(a.openAmount)} <span className="text-xs text-slate-400">({a.openDealsCount})</span></td>
                <td className="text-right text-emerald-700">{money(a.commitAmount)}</td><td className="text-right">{money(a.wonAmount)}</td>
                <td className="px-4 text-right text-xs text-slate-500">{ago(a.lastActivityDate)}</td>
              </tr>))}</tbody></table></div>
        )}
      </Panel>

      <Panel title="Team" icon={<Users2 className="h-4 w-4" />} right={<div className="flex items-center gap-3"><span className="text-xs text-slate-500" data-testid="text-seat-usage"><b className="es-num text-slate-800">{users.data?.activeMemberCount ?? "–"} / {users.data?.userLimit ?? 10}</b> active sales reps</span><Btn size="sm" onClick={() => setUserDialog({ mode: "create" })} disabled={!!users.data && users.data.activeMemberCount >= users.data.userLimit} data-testid="button-add-rep"><UserPlus className="h-3.5 w-3.5" />Add rep</Btn></div>} pad={false}>
        {users.data && <div className="h-1 bg-slate-100"><div className="h-full bg-blue-600 transition-all" style={{ width: `${Math.min(100, (users.data.activeMemberCount / users.data.userLimit) * 100)}%` }} /></div>}
        {users.isLoading ? <div className="p-4"><Skel className="h-32" /></div> : (
          <ul className="divide-y divide-slate-100">{reps.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid={`row-user-${u.id}`}>
              <div className="min-w-0 flex-1"><div className="flex items-center gap-2 text-sm font-bold text-slate-800">{u.displayName}{u.role === "admin" && <Pill tone="blue">Admin</Pill>}{!u.active && <Pill tone="slate">Inactive</Pill>}</div><div className="text-xs text-slate-500">{u.email} · {u.title ?? "—"} · {u.territory ?? "—"}</div></div>
              <div className="flex items-center gap-2">
                <Btn size="sm" variant="outline" onClick={() => setUserDialog({ mode: "edit", user: u })} data-testid={`button-edit-user-${u.id}`}><UserRoundPen className="h-3.5 w-3.5" />Edit</Btn>
                {u.role !== "admin" && <Btn size="sm" variant={u.active ? "outline" : "soft"} disabled={updUser.isPending} onClick={() => updUser.mutate({ id: u.id, data: { active: !u.active } }, { onSuccess: () => { toast({ title: u.active ? "Deactivated" : "Reactivated" }); refresh(); }, onError: (e) => toast({ title: "Not changed", description: errMsg(e), variant: "destructive" }) })} data-testid={`button-toggle-active-${u.id}`}>{u.active ? "Deactivate" : "Reactivate"}</Btn>}
              </div>
            </li>))}</ul>
        )}
      </Panel>
      <AdminOperationsPanels />
      <UserEditor
        key={userDialog?.mode === "edit" ? `edit-${userDialog.user.id}` : "create-user"}
        open={userDialog !== null}
        user={userDialog?.mode === "edit" ? userDialog.user : null}
        onOpenChange={(open) => { if (!open) setUserDialog(null); }}
        onDone={refresh}
      />
    </div>
  );
}

function AdminOperationsPanels() {
  const settings = useGetSystemSettings({ query: { queryKey: getGetSystemSettingsQueryKey() } });
  const upd = useUpdateSystemSettings();
  const scout = useRunOvernightScout();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [devices, setDevices] = useState("");
  const [label, setLabel] = useState("");
  const [regions, setRegions] = useState("");
  const [budget, setBudget] = useState("");
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    if (settings.data) {
      setDevices(String(settings.data.globalDevicesDeployed));
      setLabel(settings.data.globalDevicesLabel);
      setRegions(settings.data.globalDevicesRegions);
      setBudget(String(settings.data.dailySearchBudget));
      setEnabled(settings.data.overnightScoutEnabled);
    }
  }, [settings.data]);

  const saveTelemetry = (e: React.FormEvent) => {
    e.preventDefault();
    upd.mutate(
      { data: { globalDevicesDeployed: Number(devices) || 0, globalDevicesLabel: label, globalDevicesRegions: regions } },
      {
        onSuccess: () => {
          toast({ title: "Landing-page counter updated" });
          qc.invalidateQueries({ queryKey: getGetSystemSettingsQueryKey() });
          qc.invalidateQueries({ queryKey: getGetPublicStatsQueryKey() });
        },
        onError: (err) => toast({ title: "Not saved", description: errMsg(err), variant: "destructive" }),
      },
    );
  };

  const saveScoutSettings = (e: React.FormEvent) => {
    e.preventDefault();
    upd.mutate(
      { data: { dailySearchBudget: Number(budget) || 40, overnightScoutEnabled: enabled } },
      {
        onSuccess: () => {
          toast({ title: "Overnight scout settings saved" });
          qc.invalidateQueries({ queryKey: getGetSystemSettingsQueryKey() });
        },
        onError: (err) => toast({ title: "Not saved", description: errMsg(err), variant: "destructive" }),
      },
    );
  };

  const runNow = () => {
    scout.mutate(undefined, {
      onSuccess: (res) => {
        toast({ title: "Overnight scout finished", description: res.message });
        qc.invalidateQueries({ queryKey: getGetSystemSettingsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetTodayBriefingQueryKey() });
      },
      onError: (err) => toast({ title: "Scout run failed", description: errMsg(err), variant: "destructive" }),
    });
  };

  const used = settings.data?.searchesUsedToday ?? 0;
  const cap = settings.data?.dailySearchBudget ?? 40;
  const pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* G12: Global Devices Deployed Counter Settings */}
      <Panel title="Landing Page · Global Devices Deployed (G12)" icon={<Globe2 className="h-4 w-4" />}>
        <form className="space-y-3" onSubmit={saveTelemetry}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Total Xense devices deployed">
              <input type="number" min="0" className="es-field es-num" value={devices} onChange={(e) => setDevices(e.target.value)} data-testid="input-global-devices" />
            </Field>
            <Field label="Regions displayed">
              <input className="es-field" value={regions} onChange={(e) => setRegions(e.target.value)} data-testid="input-global-regions" />
            </Field>
          </div>
          <Field label="Counter label">
            <input className="es-field" value={label} onChange={(e) => setLabel(e.target.value)} data-testid="input-global-label" />
          </Field>
          <div className="flex justify-end">
            <Btn type="submit" size="sm" disabled={upd.isPending} data-testid="button-save-devices">Save landing-page counter</Btn>
          </div>
        </form>
      </Panel>

      {/* W9: Overnight News Scout & Daily Budget Cap */}
      <Panel
        title="Overnight News Scout &amp; Daily Budget (W9)"
        icon={<Radar className="h-4 w-4" />}
        right={
          <Btn size="sm" variant="soft" onClick={runNow} disabled={scout.isPending} data-testid="button-run-overnight-scout">
            <Radar className="h-3.5 w-3.5" />{scout.isPending ? "Scanning…" : "Run scout now"}
          </Btn>
        }
      >
        <div className="mb-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span>Daily search budget used today</span>
            <b className="es-num text-slate-800">{used} / {cap} searches</b>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Last run: <b>{settings.data?.lastRunAt ? dateTime(settings.data.lastRunAt) : "Not run yet"}</b></span>
            <span>Uses only <code>accounts.search_query</code> (never note text)</span>
          </div>
        </div>
        <form className="flex flex-wrap items-end gap-3" onSubmit={saveScoutSettings}>
          <Field label="Daily search cap">
            <input type="number" min="1" max="500" className="es-field es-num !w-28" value={budget} onChange={(e) => setBudget(e.target.value)} data-testid="input-daily-budget" />
          </Field>
          <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} data-testid="checkbox-overnight-enabled" />
            Automated overnight schedule enabled
          </label>
          <div className="ml-auto">
            <Btn type="submit" size="sm" variant="outline" disabled={upd.isPending} data-testid="button-save-scout-settings">Save schedule</Btn>
          </div>
        </form>
      </Panel>
    </div>
  );
}

function UserEditor({ open, onOpenChange, onDone, user }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void; user: UserProfile | null }) {
  const blank = { email: "", displayName: "", password: "", title: "", territory: "", phone: "" };
  const [f, setF] = useState(blank);
  const create = useCreateUser();
  const update = useUpdateUser();
  const { toast } = useToast();
  const isEditing = user !== null;
  const pending = isEditing ? update.isPending : create.isPending;

  useEffect(() => {
    if (!open) return;
    setF(user
      ? { email: user.email, displayName: user.displayName, password: "", title: user.title ?? "", territory: user.territory ?? "", phone: user.phone ?? "" }
      : blank);
  }, [open, user]);

  const s = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setF((current) => ({ ...current, [k]: e.target.value }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const profile = {
      email: f.email.trim().toLowerCase(),
      displayName: f.displayName.trim(),
      title: f.title,
      territory: f.territory,
      phone: f.phone,
    };
    const onSuccess = () => {
      toast({ title: isEditing ? "User account updated" : `${f.displayName} added` });
      onOpenChange(false);
      onDone();
    };
    const onError = (x: unknown) => toast({
      title: isEditing ? "Not updated" : "Not added",
      description: errMsg(x),
      variant: "destructive",
    });

    if (user) {
      update.mutate({
        id: user.id,
        data: { ...profile, ...(f.password ? { password: f.password } : {}) },
      }, { onSuccess, onError });
      return;
    }
    create.mutate({
      data: {
        ...profile,
        password: f.password,
        title: f.title || undefined,
        territory: f.territory || undefined,
        phone: f.phone || undefined,
      },
    }, { onSuccess, onError });
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? "Edit user account" : "Add a sales professional"}
      description={isEditing ? "Update login details and team information. Leave the password blank to keep it unchanged." : "Create a SalesPilot login. Passwords must be at least 8 characters."}
    >
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
        <Field label="Name"><input required minLength={1} className="es-field" value={f.displayName} onChange={s("displayName")} data-testid="input-rep-name" /></Field>
        <Field label="Email"><input required type="email" className="es-field" value={f.email} onChange={s("email")} data-testid="input-rep-email" /></Field>
        <Field label={isEditing ? "New password (optional)" : "Temporary password"}>
          <PasswordInput required={!isEditing} minLength={8} value={f.password} onChange={s("password")} data-testid="input-rep-password" />
        </Field>
        <Field label="Title"><input className="es-field" value={f.title} onChange={s("title")} data-testid="input-rep-title" /></Field>
        <Field label="Territory"><input className="es-field" value={f.territory} onChange={s("territory")} data-testid="input-rep-territory" /></Field>
        <Field label="Phone"><input className="es-field" value={f.phone} onChange={s("phone")} data-testid="input-rep-phone" /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Btn type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Btn>
          <Btn type="submit" disabled={pending} data-testid="button-submit-rep">{pending ? "Saving…" : isEditing ? "Save changes" : "Add rep"}</Btn>
        </div>
      </form>
    </Modal>
  );
}
