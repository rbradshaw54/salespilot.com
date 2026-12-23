import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useParseNoteText, useCreateNote, useListAccounts, getListNotesQueryKey, getGetTodayBriefingQueryKey,
  type NoteParseResult,
} from "@workspace/api-client-react";
import { ArrowRight, Check, Swords, PenLine } from "lucide-react";
import { Btn, Field } from "@/components/kit";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/lib/fmt";

export function QuickNote({ big }: { big?: boolean }) {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<NoteParseResult | null>(null);
  const [newContact, setNewContact] = useState("");
  const [savedCompetitor, setSavedCompetitor] = useState<string | null>(null);
  const parse = useParseNoteText();
  const create = useCreateNote();
  const accounts = useListAccounts();
  const qc = useQueryClient();
  const { toast } = useToast();

  const go = () => {
    if (!text.trim()) return;
    setSavedCompetitor(null);
    parse.mutate({ data: { rawText: text.trim() } }, {
      onSuccess: (r) => { setDraft(r); setNewContact(r.isNewContact ? r.contactName ?? "" : ""); },
      onError: (e) => toast({ title: "Couldn't read that", description: errMsg(e), variant: "destructive" }),
    });
  };

  const save = () => {
    if (!draft?.accountId) { toast({ title: "Pick the company first", variant: "destructive" }); return; }
    create.mutate({ data: {
      accountId: draft.accountId, dealId: draft.dealId ?? null,
      contactId: draft.isNewContact ? null : draft.contactId ?? null,
      newContactName: draft.isNewContact && newContact ? newContact : null,
      rawText: draft.rawText, happenedOn: draft.happenedOn,
      nextStep: draft.nextStep || null, nextStepDue: draft.nextStepDue || null,
    } }, {
      onSuccess: () => {
        toast({ title: "Filed.", description: `Saved to ${draft.accountName ?? "the account"} and dated ${draft.happenedOn}.` });
        setSavedCompetitor(draft.mentionedCompetitorName ?? null);
        setDraft(null); setText("");
        qc.invalidateQueries({ queryKey: getListNotesQueryKey() });
        qc.invalidateQueries({ queryKey: getGetTodayBriefingQueryKey() });
      },
      onError: (e) => toast({ title: "Not saved", description: errMsg(e), variant: "destructive" }),
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_30px_-12px_rgba(37,99,235,0.18)] sm:p-5">
      <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500"><PenLine className="h-3.5 w-3.5 text-blue-600" />Quick note</div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()}
          placeholder="Who did you talk to? e.g. Talked to Dana at Halyard Ports, wants a CBRS demo next Tuesday"
          className={`es-field flex-1 ${big ? "!py-3 !text-[15px]" : ""}`} data-testid="input-quick-note"
        />
        <Btn onClick={go} disabled={parse.isPending || !text.trim()} className={big ? "h-12" : ""} data-testid="button-parse-note">
          {parse.isPending ? "Reading…" : <>File it <ArrowRight className="h-4 w-4" /></>}
        </Btn>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">One plain sentence. SalesPilot dates it and files it. You confirm before anything is saved — notes can't be edited after.</p>

      {draft && (
        <div className="es-rise mt-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4" data-testid="panel-note-confirm">
          <div className="mb-3 text-sm font-bold text-slate-800">Here's how I read it. Fix anything, then confirm.</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Company">
              <select className="es-field" value={draft.accountId ?? ""} data-testid="select-note-account"
                onChange={(e) => { const id = Number(e.target.value) || null; setDraft({ ...draft, accountId: id, accountName: accounts.data?.find((a) => a.id === id)?.name ?? null }); }}>
                <option value="">Choose a company…</option>
                {accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label={draft.isNewContact ? "New contact (will be created)" : "Contact"}>
              {draft.isNewContact
                ? <input className="es-field" value={newContact} onChange={(e) => setNewContact(e.target.value)} data-testid="input-note-new-contact" />
                : <input className="es-field bg-slate-50" value={draft.contactName ?? "No contact matched"} readOnly />}
            </Field>
            <Field label="Happened on"><input type="date" className="es-field" value={draft.happenedOn?.slice(0, 10)} onChange={(e) => setDraft({ ...draft, happenedOn: e.target.value })} data-testid="input-note-date" /></Field>
            <Field label="Follow-up due"><input type="date" className="es-field" value={draft.nextStepDue?.slice(0, 10) ?? ""} onChange={(e) => setDraft({ ...draft, nextStepDue: e.target.value || null })} data-testid="input-note-due" /></Field>
            <div className="sm:col-span-2"><Field label="Next step"><input className="es-field" value={draft.nextStep ?? ""} onChange={(e) => setDraft({ ...draft, nextStep: e.target.value })} data-testid="input-note-next" /></Field></div>
          </div>
          <blockquote className="mt-3 border-l-2 border-slate-300 pl-3 text-sm italic text-slate-600">"{draft.rawText}"</blockquote>
          {draft.mentionedCompetitorName && (
            <div className="mt-3 flex items-center gap-2 text-sm text-slate-700"><Swords className="h-4 w-4 text-rose-500" />Mentions <b>{draft.mentionedCompetitorName}</b>. <Link href="/compare" className="font-semibold text-blue-600 hover:underline">Open the comparison</Link></div>
          )}
          <div className="mt-4 flex gap-2">
            <Btn onClick={save} disabled={create.isPending} data-testid="button-confirm-note"><Check className="h-4 w-4" />{create.isPending ? "Saving…" : "Looks right"}</Btn>
            <Btn variant="ghost" onClick={() => setDraft(null)} data-testid="button-cancel-note">Cancel</Btn>
          </div>
        </div>
      )}
      {savedCompetitor && (
        <div className="es-rise mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          <Swords className="h-4 w-4" />You mentioned {savedCompetitor}. <Link href="/compare" className="font-bold underline" data-testid="link-compare-competitor">See how we compare</Link>
        </div>
      )}
    </div>
  );
}
