import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListContacts, useCreateContact, useUpdateContact, useDeleteContact, useListAccounts, useImportContactsCsv, useExportContactsCsv, useRefreshContactWorkBio,
  getListContactsQueryKey, getExportContactsCsvQueryKey, type ContactItem,
} from "@workspace/api-client-react";
import { Plus, Search, Upload, Download, Pencil, Trash2, UsersRound, Globe2, ExternalLink } from "lucide-react";
import { PageHeader, Btn, Seg, Empty, ErrorBox, SkelRows, Pill, Dot, Modal, Field } from "@/components/kit";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { toneFor, day, errMsg, downloadText } from "@/lib/fmt";

const STATUSES = ["Lead", "Contact", "Customer", "Lost"];
const fresh = (c: ContactItem) => c.daysSinceContact == null ? "red" : c.daysSinceContact <= 30 ? "green" : c.daysSinceContact <= 90 ? "yellow" : "red";

export default function Contacts() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState<ContactItem | "new" | null>(null);
  const [del, setDel] = useState<ContactItem | null>(null);
  const [imp, setImp] = useState(false);
  const [exportFmt, setExportFmt] = useState<string | null>(null);
  const params = { ...(status ? { status } : {}), ...(search ? { search } : {}) };
  const q = useListContacts(params, { query: { queryKey: getListContactsQueryKey(params) } });
  const remove = useDeleteContact();
  const refreshBio = useRefreshContactWorkBio();
  const [bioLoadingId, setBioLoadingId] = useState<number | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const lookupWorkBio = (c: ContactItem) => {
    setBioLoadingId(c.id);
    refreshBio.mutate(
      { id: c.id },
      {
        onSuccess: (res) => {
          toast({ title: res.found ? `Work bio updated for ${c.name}` : `No public work bio found for ${c.name}`, description: res.message });
          qc.invalidateQueries({ queryKey: getListContactsQueryKey() });
          setBioLoadingId(null);
        },
        onError: (e) => {
          toast({ title: "Work bio check failed", description: errMsg(e), variant: "destructive" });
          setBioLoadingId(null);
        },
      },
    );
  };
  const exp = useExportContactsCsv(exportFmt ? { format: exportFmt } : undefined, { query: { enabled: !!exportFmt, queryKey: getExportContactsCsvQueryKey(exportFmt ? { format: exportFmt } : undefined), staleTime: 0, gcTime: 0 } });
  const expData = exp.data;
  useEffect(() => {
    if (expData && exportFmt) { downloadText(expData.filename, expData.csvContent); setExportFmt(null); }
  }, [expData, exportFmt]);

  return (
    <div>
      <PageHeader eyebrow="People" title="Contacts" sub="Green: talked within 30 days. Yellow: within 90. Red: over 90 or never."
        actions={<>
          <Btn variant="outline" onClick={() => setImp(true)} data-testid="button-import-csv"><Upload className="h-4 w-4" />Import CSV</Btn>
          <Btn variant="outline" onClick={() => setExportFmt("csv")} disabled={exp.isFetching} data-testid="button-export-csv"><Download className="h-4 w-4" />CSV</Btn>
          <Btn variant="outline" onClick={() => setExportFmt("google")} disabled={exp.isFetching} data-testid="button-export-google"><Download className="h-4 w-4" />Google Contacts</Btn>
          <Btn onClick={() => setEdit("new")} data-testid="button-add-contact"><Plus className="h-4 w-4" />Add contact</Btn>
        </>} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="es-field !pl-9" placeholder="Search name, company, email…" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-contacts" /></div>
        <Seg value={status} onChange={setStatus} testid="filter-status" options={[{ value: "", label: "All" }, ...STATUSES.map((s) => ({ value: s, label: s }))]} />
      </div>
      {q.isLoading ? <SkelRows n={6} /> : q.isError ? <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} /> : !q.data?.length ? (
        <Empty icon={<UsersRound className="h-5 w-5" />} title="No contacts found." body="Add one, import a CSV, or mention a new person in a quick note." action={<Btn onClick={() => setEdit("new")}><Plus className="h-4 w-4" />Add contact</Btn>} />
      ) : (
        <div className="es-stagger grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {q.data.map((c) => (
            <div key={c.id} className="group rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm" data-testid={`card-contact-${c.id}`}>
              <div className="flex items-start gap-3">
                <div className="mt-1"><Dot tone={fresh(c)} title={c.daysSinceContact != null ? `${c.daysSinceContact} days since contact` : "Never contacted"} /></div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-slate-800">{c.name}</div>
                  <div className="truncate text-xs text-slate-500">{c.title ?? "—"} · <Link href={`/customers/${c.accountId}`} className="font-semibold text-blue-600 hover:underline">{c.accountName}</Link></div>
                  <div className="mt-1 truncate text-xs text-slate-500">{[c.email, c.phone].filter(Boolean).join(" · ") || "No email or phone"}</div>
                  <div className="mt-1 text-[11px] text-slate-400">{c.daysSinceContact != null ? `Last contact ${c.daysSinceContact}d ago` : "Never contacted"}{c.ownerName ? ` · ${c.ownerName}` : ""}</div>
                  {c.bio && (
                    <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
                      <div>{c.bio}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                        <span>Public work info only</span>
                        {c.bioCheckedOn && <span>· checked {day(c.bioCheckedOn)}</span>}
                        {c.bioSourceUrl && (
                          <a href={c.bioSourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline">
                            Source <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <Pill tone={toneFor(c.status)}>{c.status}</Pill>
              </div>
              <div className="mt-2 flex justify-end gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                <Btn size="sm" variant="ghost" disabled={bioLoadingId === c.id} onClick={() => lookupWorkBio(c)} data-testid={`button-work-bio-${c.id}`}>
                  <Globe2 className="h-3.5 w-3.5" />{bioLoadingId === c.id ? "Checking…" : "Work bio"}
                </Btn>
                <Btn size="sm" variant="ghost" onClick={() => setEdit(c)} data-testid={`button-edit-contact-${c.id}`}><Pencil className="h-3.5 w-3.5" />Edit</Btn>
                <Btn size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setDel(c)} data-testid={`button-delete-contact-${c.id}`}><Trash2 className="h-3.5 w-3.5" />Delete</Btn>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && <ContactForm item={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
      <ImportDialog open={imp} onOpenChange={setImp} />
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete {del?.name}?</AlertDialogTitle><AlertDialogDescription>This removes the contact. Notes already filed stay in the log.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction className="bg-rose-600 hover:bg-rose-700" data-testid="button-confirm-delete" onClick={() => del && remove.mutate({ id: del.id }, { onSuccess: () => { toast({ title: "Contact deleted" }); qc.invalidateQueries({ queryKey: getListContactsQueryKey() }); }, onError: (e) => toast({ title: "Not deleted", description: errMsg(e), variant: "destructive" }) })}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ContactForm({ item, onClose }: { item: ContactItem | null; onClose: () => void }) {
  const [f, setF] = useState({ accountId: item?.accountId ? String(item.accountId) : "", name: item?.name ?? "", title: item?.title ?? "", email: item?.email ?? "", phone: item?.phone ?? "", status: item?.status ?? "Lead", bio: item?.bio ?? "", bioSourceUrl: item?.bioSourceUrl ?? "" });
  const accounts = useListAccounts();
  const create = useCreateContact();
  const update = useUpdateContact();
  const qc = useQueryClient();
  const { toast } = useToast();
  const s = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...f, accountId: Number(f.accountId) };
    const opts = { onSuccess: () => { toast({ title: item ? "Contact updated" : "Contact added" }); qc.invalidateQueries({ queryKey: getListContactsQueryKey() }); onClose(); }, onError: (x: unknown) => toast({ title: "Not saved", description: errMsg(x), variant: "destructive" }) };
    if (item) update.mutate({ id: item.id, data }, opts); else create.mutate({ data }, opts);
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={item ? `Edit ${item.name}` : "Add a contact"}>
      <form className="grid gap-3" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input required className="es-field" value={f.name} onChange={s("name")} data-testid="input-contact-name" /></Field>
          <Field label="Company"><select required className="es-field" value={f.accountId} onChange={s("accountId")} data-testid="select-contact-account"><option value="">Choose…</option>{accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          <Field label="Title"><input className="es-field" value={f.title} onChange={s("title")} data-testid="input-contact-title" /></Field>
          <Field label="Status"><select className="es-field" value={f.status} onChange={s("status")} data-testid="select-contact-status">{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Email"><input type="email" className="es-field" value={f.email} onChange={s("email")} data-testid="input-contact-email" /></Field>
          <Field label="Phone"><input className="es-field" value={f.phone} onChange={s("phone")} data-testid="input-contact-phone" /></Field>
        </div>
        <Field label="Bio"><textarea rows={2} className="es-field" value={f.bio} onChange={s("bio")} data-testid="input-contact-bio" /></Field>
        <Field label="Bio source link" hint="Where the bio came from, e.g. LinkedIn or a company page."><input type="url" className="es-field" value={f.bioSourceUrl} onChange={s("bioSourceUrl")} data-testid="input-contact-bio-source" /></Field>
        <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" disabled={create.isPending || update.isPending} data-testid="button-submit-contact">{item ? "Save" : "Add contact"}</Btn></div>
      </form>
    </Modal>
  );
}

function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [csv, setCsv] = useState("");
  const imp = useImportContactsCsv();
  const qc = useQueryClient();
  return (
    <Modal open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { imp.reset(); setCsv(""); } }} title="Import contacts from CSV" description="Paste CSV text or choose a file. Columns like name, company, title, email, phone, status, notes." wide>
      <input type="file" accept=".csv,text/csv" className="text-sm" data-testid="input-csv-file" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setCsv(await file.text()); }} />
      <textarea rows={8} className="es-field font-mono text-xs" placeholder={"name,company,title,email,status\nDana Okafor,Halyard Ports,Network Lead,dana@halyard.example,Lead"} value={csv} onChange={(e) => setCsv(e.target.value)} data-testid="input-csv-text" />
      {imp.data && (
        <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200" data-testid="status-import-result">
          {imp.data.created} created · {imp.data.updated} updated · {imp.data.notesImported} notes imported
          {imp.data.errors.length > 0 && <ul className="mt-2 list-disc pl-5 text-xs text-rose-700">{imp.data.errors.map((er, i) => <li key={i}>{er}</li>)}</ul>}
        </div>
      )}
      {imp.isError && <div className="text-sm text-rose-600">{errMsg(imp.error)}</div>}
      <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={() => onOpenChange(false)}>Close</Btn>
        <Btn disabled={!csv.trim() || imp.isPending} onClick={() => imp.mutate({ data: { csvText: csv } }, { onSuccess: () => qc.invalidateQueries({ queryKey: getListContactsQueryKey() }) })} data-testid="button-run-import"><Upload className="h-4 w-4" />{imp.isPending ? "Importing…" : "Import"}</Btn></div>
    </Modal>
  );
}
