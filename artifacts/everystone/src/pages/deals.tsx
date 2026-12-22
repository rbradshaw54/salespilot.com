import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListDeals, useCreateDeal, useUpdateDeal, useDeleteDeal, useListStages, useListAccounts, useListContacts, useExportDealsCsv,
  getListDealsQueryKey, getListStagesQueryKey, getExportDealsCsvQueryKey, getListContactsQueryKey, type DealItem, type UserProfile,
} from "@workspace/api-client-react";
import { Plus, Search, Download, Pencil, Trash2, Handshake, CalendarClock } from "lucide-react";
import { PageHeader, Btn, Seg, Empty, ErrorBox, SkelRows, Pill, Dot, Modal, Field, Stat } from "@/components/kit";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { money, day, toneFor, forecastTone, FORECASTS, errMsg, downloadText } from "@/lib/fmt";

export default function Deals({ user }: { user: UserProfile }) {
  const [stage, setStage] = useState("");
  const [fc, setFc] = useState("");
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState<DealItem | "new" | null>(null);
  const [del, setDel] = useState<DealItem | null>(null);
  const [exporting, setExporting] = useState(false);
  const params = { ...(stage ? { stageId: Number(stage) } : {}), ...(fc ? { forecastCategory: fc } : {}), ...(search ? { search } : {}) };
  const q = useListDeals(params, { query: { queryKey: getListDealsQueryKey(params) } });
  const stages = useListStages({ query: { queryKey: getListStagesQueryKey() } });
  const exp = useExportDealsCsv({ query: { enabled: exporting, queryKey: getExportDealsCsvQueryKey(), staleTime: 0, gcTime: 0 } });
  const remove = useDeleteDeal();
  const qc = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    if (exporting && exp.data) { downloadText(exp.data.filename, exp.data.csvContent); setExporting(false); }
  }, [exporting, exp.data]);

  const rows = q.data ?? [];
  const open = rows.filter((d) => !d.outcome);
  const won = rows.filter((d) => d.outcome === "won");
  const sum = (arr: DealItem[]) => arr.reduce((s, d) => s + d.amount, 0);

  return (
    <div>
      <PageHeader eyebrow={user.role === "admin" ? "Team pipeline" : "Your pipeline"} title="Deals" sub="Real dollars by forecast category. The bar shows how far through the sales process a deal is — not odds."
        actions={<>
          <Btn variant="outline" disabled={exp.isFetching} onClick={() => { exp.refetch(); setExporting(true); }} data-testid="button-export-deals"><Download className="h-4 w-4" />Export CSV</Btn>
          <Btn onClick={() => setEdit("new")} data-testid="button-add-deal"><Plus className="h-4 w-4" />Add deal</Btn>
        </>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open" value={money(sum(open))} tone="blue" sub={`${open.length} deals`} />
        <Stat label="Commit" value={money(sum(open.filter((d) => d.forecastCategory === "Commit")))} tone="green" />
        <Stat label="Best Case" value={money(sum(open.filter((d) => d.forecastCategory === "Best Case")))} tone="blue" />
        <Stat label="Won" value={money(sum(won))} tone="green" sub={`${won.length} deals`} />
      </div>
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="es-field !pl-9" placeholder="Search deals or companies…" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-deals" /></div>
        <select className="es-field lg:!w-48" value={stage} onChange={(e) => setStage(e.target.value)} data-testid="select-stage-filter"><option value="">All stages</option>{stages.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <Seg value={fc} onChange={setFc} testid="filter-forecast" options={[{ value: "", label: "All" }, ...FORECASTS.map((f) => ({ value: f, label: f }))]} />
      </div>
      {q.isLoading ? <SkelRows n={6} /> : q.isError ? <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} /> : !rows.length ? (
        <Empty icon={<Handshake className="h-5 w-5" />} title="No deals match." action={<Btn onClick={() => setEdit("new")}><Plus className="h-4 w-4" />Add deal</Btn>} />
      ) : (
        <div className="es-stagger space-y-2">
          {rows.map((d) => (
            <div key={d.id} className="group grid gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm md:grid-cols-[1fr_220px_120px_auto] md:items-center" data-testid={`row-deal-${d.id}`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><Dot tone={toneFor(d.staleness)} title={`Updated ${d.daysSinceUpdate ?? "?"}d ago`} /><span className="text-sm font-bold text-slate-800">{d.name}</span>
                  <Pill tone={d.outcome ? toneFor(d.outcome) : forecastTone(d.forecastCategory)}>{d.outcome ? d.outcome.toUpperCase() : d.forecastCategory}</Pill></div>
                <div className="mt-0.5 text-xs text-slate-500"><Link href={`/customers/${d.accountId}`} className="font-semibold text-blue-600 hover:underline">{d.accountName}</Link>{d.contactName ? ` · ${d.contactName}` : ""}{d.ownerName ? ` · ${d.ownerName}` : ""}{d.closingDate ? ` · closes ${day(d.closingDate)}` : ""}</div>
                {d.nextStep && <div className={`mt-1 inline-flex items-center gap-1 text-xs ${d.nextStepOverdue ? "text-rose-700" : "text-slate-600"}`}><CalendarClock className="h-3 w-3" />{d.nextStep}{d.nextStepDue ? ` · ${day(d.nextStepDue)}` : ""}</div>}
                {d.reasonForLoss && <div className="mt-1 text-xs text-rose-700">Lost because: {d.reasonForLoss}</div>}
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-500"><span className="font-semibold text-slate-700">{d.stageName}</span><span>process {d.progressPct}%</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-all duration-700 ${d.outcome === "lost" ? "bg-rose-400" : d.outcome === "won" ? "bg-emerald-500" : "bg-blue-600"}`} style={{ width: `${d.progressPct}%` }} /></div>
              </div>
              <div className="es-num text-lg font-extrabold text-slate-800 md:text-right">{money(d.amount)}</div>
              <div className="flex gap-1">
                <Btn size="sm" variant="ghost" onClick={() => setEdit(d)} data-testid={`button-edit-deal-${d.id}`}><Pencil className="h-3.5 w-3.5" /></Btn>
                <Btn size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setDel(d)} data-testid={`button-delete-deal-${d.id}`}><Trash2 className="h-3.5 w-3.5" /></Btn>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && <DealForm item={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete "{del?.name}"?</AlertDialogTitle><AlertDialogDescription>If the deal was lost, consider editing it with a reason for loss instead, so the roll-up keeps the history.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction className="bg-rose-600 hover:bg-rose-700" data-testid="button-confirm-delete-deal" onClick={() => del && remove.mutate({ id: del.id }, { onSuccess: () => { toast({ title: "Deal deleted" }); qc.invalidateQueries({ queryKey: getListDealsQueryKey() }); }, onError: (e) => toast({ title: "Not deleted", description: errMsg(e), variant: "destructive" }) })}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DealForm({ item, onClose }: { item: DealItem | null; onClose: () => void }) {
  const [f, setF] = useState({
    accountId: item ? String(item.accountId) : "", contactId: item?.contactId ? String(item.contactId) : "", name: item?.name ?? "", description: item?.description ?? "",
    stageId: item ? String(item.stageId) : "", forecastCategory: item?.forecastCategory ?? "Pipeline", amount: item ? String(item.amount) : "", closingDate: item?.closingDate?.slice(0, 10) ?? "", reasonForLoss: item?.reasonForLoss ?? "",
  });
  const accounts = useListAccounts();
  const stages = useListStages({ query: { queryKey: getListStagesQueryKey() } });
  const cParams = f.accountId ? { accountId: Number(f.accountId) } : undefined;
  const contacts = useListContacts(cParams, { query: { enabled: !!f.accountId, queryKey: getListContactsQueryKey(cParams) } });
  const create = useCreateDeal();
  const update = useUpdateDeal();
  const qc = useQueryClient();
  const { toast } = useToast();
  const s = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const selStage = stages.data?.find((x) => String(x.id) === f.stageId);
  const isLost = selStage?.outcome === "lost";
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const base = { name: f.name, description: f.description || undefined, contactId: f.contactId ? Number(f.contactId) : null, stageId: Number(f.stageId), forecastCategory: f.forecastCategory, amount: Number(f.amount) || 0, closingDate: f.closingDate || null };
    const opts = { onSuccess: () => { toast({ title: item ? "Deal updated" : "Deal added" }); qc.invalidateQueries({ queryKey: getListDealsQueryKey() }); onClose(); }, onError: (x: unknown) => toast({ title: "Not saved", description: errMsg(x), variant: "destructive" }) };
    if (item) update.mutate({ id: item.id, data: { ...base, reasonForLoss: f.reasonForLoss || null } }, opts);
    else create.mutate({ data: { ...base, accountId: Number(f.accountId) } }, opts);
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={item ? "Edit deal" : "Add a deal"} wide>
      <form className="grid gap-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Deal name"><input required className="es-field" value={f.name} onChange={s("name")} data-testid="input-deal-name" /></Field>
          <Field label="Company"><select required disabled={!!item} className="es-field" value={f.accountId} onChange={s("accountId")} data-testid="select-deal-account"><option value="">Choose…</option>{accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          <Field label="Contact"><select className="es-field" value={f.contactId} onChange={s("contactId")} data-testid="select-deal-contact"><option value="">None</option>{contacts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Amount (USD)"><input required type="number" min="0" step="1" className="es-field es-num" value={f.amount} onChange={s("amount")} data-testid="input-deal-amount" /></Field>
          <Field label="Stage"><select required className="es-field" value={f.stageId} onChange={s("stageId")} data-testid="select-deal-stage"><option value="">Choose…</option>{stages.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
          <Field label="Forecast category"><select className="es-field" value={f.forecastCategory} onChange={s("forecastCategory")} data-testid="select-deal-forecast">{FORECASTS.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Closing date"><input type="date" className="es-field" value={f.closingDate} onChange={s("closingDate")} data-testid="input-deal-close" /></Field>
        </div>
        {selStage?.exitCriteria && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"><b>Exit criteria:</b> {selStage.exitCriteria}</p>}
        <Field label="Description"><textarea rows={3} className="es-field" value={f.description} onChange={s("description")} data-testid="input-deal-description" /></Field>
        {(item || isLost) && <Field label="Reason for loss" hint={isLost ? "Required context for lost deals." : "Fill in only if the deal was lost."}><input className="es-field" value={f.reasonForLoss} onChange={s("reasonForLoss")} disabled={!item} data-testid="input-deal-loss" /></Field>}
        <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" disabled={create.isPending || update.isPending} data-testid="button-submit-deal">{item ? "Save" : "Add deal"}</Btn></div>
      </form>
    </Modal>
  );
}
