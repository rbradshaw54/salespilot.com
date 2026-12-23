import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListDocuments, useCreateDocument, useApproveDocument, useSendDocument, useListAccounts, useListContacts,
  getListDocumentsQueryKey, getListContactsQueryKey, type DocumentItem, type DocumentSendResponse, type UserProfile,
} from "@workspace/api-client-react";
import { FileText, Lock, AlertTriangle, ShieldCheck, Send, Plus, Ban } from "lucide-react";
import { PageHeader, Btn, Empty, ErrorBox, SkelRows, Pill, Modal, Field, Seg } from "@/components/kit";
import { CopyBtn } from "@/components/email-drawer";
import { useToast } from "@/hooks/use-toast";
import { day, errMsg, today } from "@/lib/fmt";

export default function Documents({ user }: { user: UserProfile }) {
  const isAdmin = user.role === "admin";
  const q = useListDocuments({ query: { queryKey: getListDocumentsQueryKey() } });
  const approve = useApproveDocument();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [cat, setCat] = useState("");
  const [sendDoc, setSendDoc] = useState<DocumentItem | null>(null);
  const [addOpen, setAddOpen] = useState<DocumentItem | "new" | null>(null);
  const cats = Array.from(new Set((q.data ?? []).map((d) => d.category)));
  const rows = (q.data ?? []).filter((d) => !cat || d.category === cat);

  return (
    <div>
      <PageHeader eyebrow="Shared library" title="Documents" sub="Collateral and agreements. Stale after 6 months. Some need an NDA or Admin approval before they go out."
        actions={isAdmin && <Btn onClick={() => setAddOpen("new")} data-testid="button-add-document"><Plus className="h-4 w-4" />Add document</Btn>} />
      {cats.length > 1 && <div className="mb-4"><Seg value={cat} onChange={setCat} testid="filter-category" options={[{ value: "", label: "All" }, ...cats.map((c) => ({ value: c, label: c }))]} /></div>}
      {q.isLoading ? <SkelRows n={5} /> : q.isError ? <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} /> : !rows.length ? (
        <Empty icon={<FileText className="h-5 w-5" />} title="The library is empty." body={isAdmin ? "Add the first document." : "Ask your Admin to add collateral."} />
      ) : (
        <div className="es-stagger grid gap-3 md:grid-cols-2">
          {rows.map((d) => (
            <article key={d.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4" data-testid={`card-document-${d.id}`}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><FileText className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-800">{d.name} <span className="font-medium text-slate-400">{d.versionLabel}</span></div>
                  <div className="text-xs text-slate-500">{d.category} · dated {day(d.fileDate)} · sent {d.sendCount}x</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {d.internalOnly && <Pill tone="slate"><Lock className="h-3 w-3" />Internal only</Pill>}
                {d.ndaRequired && <Pill tone="yellow">NDA required</Pill>}
                {d.isStale && <Pill tone="red"><AlertTriangle className="h-3 w-3" />Over 6 months old</Pill>}
                {d.isApproved ? <Pill tone="green"><ShieldCheck className="h-3 w-3" />Approved{d.approvedByName ? ` by ${d.approvedByName}` : ""}</Pill> : <Pill tone="yellow">Awaiting approval</Pill>}
              </div>
              {d.useWhen && <p className="mt-2 text-sm text-slate-600"><span className="font-semibold text-slate-800">Use it when</span> {d.useWhen}</p>}
              <div className="mt-auto flex flex-wrap gap-2 pt-3">
                <Btn size="sm" disabled={d.internalOnly} onClick={() => setSendDoc(d)} data-testid={`button-send-${d.id}`}><Send className="h-3.5 w-3.5" />Send to customer</Btn>
                {isAdmin && !d.isApproved && <Btn size="sm" variant="soft" disabled={approve.isPending} onClick={() => approve.mutate({ id: d.id }, { onSuccess: () => { toast({ title: "Approved" }); qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() }); }, onError: (e) => toast({ title: "Not approved", description: errMsg(e), variant: "destructive" }) })} data-testid={`button-approve-${d.id}`}><ShieldCheck className="h-3.5 w-3.5" />Approve</Btn>}
                {isAdmin && <Btn size="sm" variant="ghost" onClick={() => setAddOpen(d)} data-testid={`button-new-version-${d.id}`}><Plus className="h-3.5 w-3.5" />New version</Btn>}
              </div>
            </article>
          ))}
        </div>
      )}
      {sendDoc && <SendFlow doc={sendDoc} onClose={() => setSendDoc(null)} />}
      {addOpen && <DocForm base={addOpen === "new" ? null : addOpen} onClose={() => setAddOpen(null)} />}
    </div>
  );
}

function SendFlow({ doc, onClose }: { doc: DocumentItem; onClose: () => void }) {
  const [accountId, setAccountId] = useState("");
  const [contactId, setContactId] = useState("");
  const [blocked, setBlocked] = useState<string | null>(null);
  const [res, setRes] = useState<DocumentSendResponse | null>(null);
  const accounts = useListAccounts();
  const cp = accountId ? { accountId: Number(accountId) } : undefined;
  const contacts = useListContacts(cp, { query: { enabled: !!accountId, queryKey: getListContactsQueryKey(cp) } });
  const send = useSendDocument();
  const qc = useQueryClient();
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={res ? "Draft ready to copy" : `Send ${doc.name}`} description={res ? "Copy this into your own email and attach the file. SalesPilot doesn't send it for you." : "We check NDA and approval rules before drafting."} wide>
      {!res ? (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); setBlocked(null); send.mutate({ id: doc.id, data: { accountId: Number(accountId), contactId: contactId ? Number(contactId) : null } }, {
          onSuccess: (r) => { setRes(r); qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() }); }, onError: (x) => setBlocked(errMsg(x)) }); }}>
          <Field label="Customer"><select required className="es-field" value={accountId} onChange={(e) => { setAccountId(e.target.value); setContactId(""); }} data-testid="select-send-account"><option value="">Choose…</option>{accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.name}{a.hasNda ? " (NDA on file)" : ""}</option>)}</select></Field>
          <Field label="Contact"><select className="es-field" value={contactId} onChange={(e) => setContactId(e.target.value)} data-testid="select-send-contact"><option value="">No specific contact</option>{contacts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          {blocked && (
            <div className="flex gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" data-testid="status-send-blocked"><Ban className="mt-0.5 h-4 w-4 shrink-0" /><div><b>Can't send this yet.</b><div>{blocked}</div></div></div>
          )}
          <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" disabled={!accountId || send.isPending} data-testid="button-submit-send"><Send className="h-4 w-4" />{send.isPending ? "Checking…" : "Draft the email"}</Btn></div>
        </form>
      ) : (
        <div className="space-y-3" data-testid="panel-send-result">
          <div className="rounded-xl border border-slate-200">
            <div className="border-b border-slate-100 p-3 text-sm"><span className="text-slate-400">Subject:</span> <b className="text-slate-800">{res.draftedSubject}</b></div>
            <pre className="whitespace-pre-wrap p-3 font-sans text-sm leading-relaxed text-slate-700">{res.draftedBody}</pre>
          </div>
          <div className="flex flex-wrap items-center gap-2"><CopyBtn text={`Subject: ${res.draftedSubject}\n\n${res.draftedBody}`} label="Copy email" testid="button-copy-send" /><span className="text-xs text-slate-500">Logged as sent to {res.sendRecord.accountName} on {day(res.sendRecord.sentAt)}. A follow-up note was added.</span></div>
          <div className="flex justify-end"><Btn onClick={onClose}>Done</Btn></div>
        </div>
      )}
    </Modal>
  );
}

function DocForm({ base, onClose }: { base: DocumentItem | null; onClose: () => void }) {
  const [f, setF] = useState({ name: base?.name ?? "", category: base?.category ?? "Collateral", useWhen: base?.useWhen ?? "", emailText: base?.emailText ?? "", internalOnly: base?.internalOnly ?? false, ndaRequired: base?.ndaRequired ?? false, versionLabel: "", fileDate: today() });
  const create = useCreateDocument();
  const qc = useQueryClient();
  const { toast } = useToast();
  const s = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={base ? `New version of ${base.name}` : "Add a document"} wide>
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate({ data: { ...f, useWhen: f.useWhen || undefined, emailText: f.emailText || undefined } }, {
        onSuccess: () => { toast({ title: "Document added" }); qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() }); onClose(); }, onError: (x) => toast({ title: "Not added", description: errMsg(x), variant: "destructive" }) }); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input required className="es-field" value={f.name} onChange={s("name")} data-testid="input-doc-name" /></Field>
          <Field label="Category"><select className="es-field" value={f.category} onChange={s("category")} data-testid="select-doc-category"><option>Collateral</option><option>Agreement</option><option>Datasheet</option><option>Case study</option><option>Pricing</option></select></Field>
          <Field label="Version"><input required className="es-field" placeholder="v2.1" value={f.versionLabel} onChange={s("versionLabel")} data-testid="input-doc-version" /></Field>
          <Field label="File date"><input type="date" required className="es-field" value={f.fileDate} onChange={s("fileDate")} data-testid="input-doc-date" /></Field>
        </div>
        <Field label="Use it when…"><input className="es-field" value={f.useWhen} onChange={s("useWhen")} data-testid="input-doc-usewhen" /></Field>
        <Field label="Email text"><textarea rows={3} className="es-field" value={f.emailText} onChange={s("emailText")} data-testid="input-doc-email" /></Field>
        <div className="flex flex-wrap gap-4 text-sm text-slate-700">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.internalOnly} onChange={(e) => setF({ ...f, internalOnly: e.target.checked })} data-testid="checkbox-doc-internal" />Internal only</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.ndaRequired} onChange={(e) => setF({ ...f, ndaRequired: e.target.checked })} data-testid="checkbox-doc-nda" />NDA required</label>
        </div>
        <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" disabled={create.isPending} data-testid="button-submit-doc">Save</Btn></div>
      </form>
    </Modal>
  );
}
