import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useParseNoteText,
  useCreateNote,
  useListAccounts,
  getListNotesQueryKey,
  getGetTodayBriefingQueryKey,
  getListDealsQueryKey,
  getListAccountsQueryKey,
  getGetComparisonMatrixQueryKey,
  type NoteParseResult,
} from "@workspace/api-client-react";
import {
  ArrowRight, Check, Swords, PenLine, Mic, MicOff, FileText, ShieldCheck, ShieldAlert, Sparkles,
} from "lucide-react";
import { Btn, Field, Pill } from "@/components/kit";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/lib/fmt";

const INTERACTION_OPTIONS = [
  { value: "customer_replied", label: "Customer replied (+pulse)" },
  { value: "meeting_demo", label: "Meeting / Xense demo (5★)" },
  { value: "outbound_waiting", label: "Outbound / waiting (-pulse)" },
] as const;

export function QuickNote({ big }: { big?: boolean }) {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<NoteParseResult | null>(null);
  const [newContact, setNewContact] = useState("");
  const [interactionType, setInteractionType] = useState<string>("customer_replied");
  const [promoteSighting, setPromoteSighting] = useState(false);
  const [listening, setListening] = useState(false);
  const [savedCompetitor, setSavedCompetitor] = useState<string | null>(null);
  const [savedDocHint, setSavedDocHint] = useState<{ name: string; ndaBlocked: boolean } | null>(null);
  const parse = useParseNoteText();
  const create = useCreateNote();
  const accounts = useListAccounts();
  const qc = useQueryClient();
  const { toast } = useToast();

  const toggleVoice = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      toast({ title: "Voice dictation not supported in this browser", description: "Type your sentence directly instead." });
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const spoken = e.results[0]?.[0]?.transcript ?? "";
      if (spoken) setText((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const go = () => {
    if (!text.trim()) return;
    setSavedCompetitor(null);
    setSavedDocHint(null);
    parse.mutate(
      { data: { rawText: text.trim() } },
      {
        onSuccess: (r) => {
          setDraft(r);
          setNewContact(r.isNewContact ? r.contactName ?? "" : "");
          setInteractionType(r.interactionType ?? "customer_replied");
          setPromoteSighting(Boolean(r.mentionedCompetitorId));
        },
        onError: (e) => toast({ title: "Couldn't read that", description: errMsg(e), variant: "destructive" }),
      },
    );
  };

  const save = () => {
    if (!draft?.accountId) {
      toast({ title: "Pick the company first", variant: "destructive" });
      return;
    }
    create.mutate(
      {
        data: {
          accountId: draft.accountId,
          dealId: draft.dealId ?? null,
          contactId: draft.isNewContact ? null : draft.contactId ?? null,
          newContactName: draft.isNewContact && newContact ? newContact : null,
          rawText: draft.rawText,
          interactionType,
          happenedOn: draft.happenedOn,
          nextStep: draft.nextStep || null,
          nextStepDue: draft.nextStepDue || null,
          promoteCompetitorSighting: promoteSighting && Boolean(draft.mentionedCompetitorId),
          mentionedCompetitorId: draft.mentionedCompetitorId ?? null,
        },
      },
      {
        onSuccess: () => {
          const extras: string[] = [];
          if (interactionType === "meeting_demo") extras.push("buyer pulse set to 5★");
          else if (interactionType === "customer_replied") extras.push("buyer pulse boosted");
          else extras.push("outbound touch logged");
          if (promoteSighting && draft.mentionedCompetitorName) {
            extras.push(`${draft.mentionedCompetitorName} sighting added to Compare`);
          }
          toast({
            title: "Filed.",
            description: `Saved to ${draft.accountName ?? "the account"} (${extras.join(" · ")}).`,
          });
          setSavedCompetitor(draft.mentionedCompetitorName ?? null);
          if (draft.requestedDocumentName) {
            setSavedDocHint({
              name: draft.requestedDocumentName,
              ndaBlocked: Boolean(draft.ndaRequired && !draft.accountHasNda),
            });
          }
          setDraft(null);
          setText("");
          qc.invalidateQueries({ queryKey: getListNotesQueryKey() });
          qc.invalidateQueries({ queryKey: getGetTodayBriefingQueryKey() });
          qc.invalidateQueries({ queryKey: getListDealsQueryKey() });
          qc.invalidateQueries({ queryKey: getListAccountsQueryKey() });
          if (promoteSighting) qc.invalidateQueries({ queryKey: getGetComparisonMatrixQueryKey() });
        },
        onError: (e) => toast({ title: "Not saved", description: errMsg(e), variant: "destructive" }),
      },
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_30px_-12px_rgba(37,99,235,0.18)] sm:p-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
          <PenLine className="h-3.5 w-3.5 text-blue-600" />
          One-sentence quick note
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600">
          <Sparkles className="h-3 w-3" />Updates freshness, pulse, battlecard &amp; follow-up in one click
        </span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go()}
          placeholder="e.g. Spoke with Dana at Halyard Ports, liked the Xense demo, asked for datasheet, mentioned VIAVI quoted 2x"
          className={`es-field flex-1 ${big ? "!py-3 !text-[15px]" : ""}`}
          data-testid="input-quick-note"
        />
        <div className="flex gap-2">
          <Btn
            type="button"
            variant={listening ? "soft" : "outline"}
            onClick={toggleVoice}
            className={big ? "h-12" : ""}
            title="Dictate one sentence"
            data-testid="button-voice-note"
          >
            {listening ? <MicOff className="h-4 w-4 text-rose-600" /> : <Mic className="h-4 w-4" />}
            <span className="sr-only sm:not-sr-only">{listening ? "Listening…" : "Speak"}</span>
          </Btn>
          <Btn onClick={go} disabled={parse.isPending || !text.trim()} className={big ? "h-12" : ""} data-testid="button-parse-note">
            {parse.isPending ? "Reading…" : <>File it <ArrowRight className="h-4 w-4" /></>}
          </Btn>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        One plain sentence. SalesPilot dates it, updates buyer responsiveness, checks NDA collateral rules, and files it. Notes are append-only after confirmation.
      </p>

      {draft && (
        <div className="es-rise mt-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4" data-testid="panel-note-confirm">
          <div className="mb-3 text-sm font-bold text-slate-800">Here's how I read it. Fix anything, then confirm.</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Company">
              <select
                className="es-field"
                value={draft.accountId ?? ""}
                data-testid="select-note-account"
                onChange={(e) => {
                  const id = Number(e.target.value) || null;
                  setDraft({
                    ...draft,
                    accountId: id,
                    accountName: accounts.data?.find((a) => a.id === id)?.name ?? null,
                  });
                }}
              >
                <option value="">Choose a company…</option>
                {accounts.data?.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
            <Field label={draft.isNewContact ? "New contact (will be created)" : "Contact"}>
              {draft.isNewContact ? (
                <input className="es-field" value={newContact} onChange={(e) => setNewContact(e.target.value)} data-testid="input-note-new-contact" />
              ) : (
                <input className="es-field bg-slate-50" value={draft.contactName ?? "No contact matched"} readOnly />
              )}
            </Field>
            <Field label="Buyer interaction (updates 1–5 pulse)">
              <select
                className="es-field"
                value={interactionType}
                onChange={(e) => setInteractionType(e.target.value)}
                data-testid="select-note-interaction"
              >
                {INTERACTION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Happened on">
              <input
                type="date"
                className="es-field"
                value={draft.happenedOn?.slice(0, 10)}
                onChange={(e) => setDraft({ ...draft, happenedOn: e.target.value })}
                data-testid="input-note-date"
              />
            </Field>
            <Field label="Next step">
              <input
                className="es-field"
                value={draft.nextStep ?? ""}
                onChange={(e) => setDraft({ ...draft, nextStep: e.target.value })}
                data-testid="input-note-next"
              />
            </Field>
            <Field label="Follow-up due">
              <input
                type="date"
                className="es-field"
                value={draft.nextStepDue?.slice(0, 10) ?? ""}
                onChange={(e) => setDraft({ ...draft, nextStepDue: e.target.value || null })}
                data-testid="input-note-due"
              />
            </Field>
          </div>

          <blockquote className="mt-3 border-l-2 border-slate-300 pl-3 text-sm italic text-slate-600">
            "{draft.rawText}"
          </blockquote>

          {draft.requestedDocumentName && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
              <FileText className="h-4 w-4 text-blue-600" />
              <span>Detected collateral request: <b>{draft.requestedDocumentName}</b></span>
              {draft.ndaRequired ? (
                draft.accountHasNda ? (
                  <Pill tone="green"><ShieldCheck className="h-3 w-3" />NDA active — cleared to send</Pill>
                ) : (
                  <Pill tone="red"><ShieldAlert className="h-3 w-3" />NDA required — send NDA first</Pill>
                )
              ) : (
                <Pill tone="blue">Public collateral — cleared to send</Pill>
              )}
              <Link href="/documents" className="ml-auto font-semibold text-blue-600 hover:underline">Open Documents</Link>
            </div>
          )}

          {draft.mentionedCompetitorName && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <Swords className="h-4 w-4 text-rose-600" />
                <span>Mentions <b>{draft.mentionedCompetitorName}</b>.</span>
                <Link href="/compare" className="font-semibold text-blue-700 hover:underline">Open battlecard</Link>
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={promoteSighting}
                  onChange={(e) => setPromoteSighting(e.target.checked)}
                  data-testid="checkbox-promote-sighting"
                />
                Promote sighting to shared Compare battlecard
              </label>
            </div>
          )}

          <div className="mt-4 flex gap-2">
            <Btn onClick={save} disabled={create.isPending} data-testid="button-confirm-note">
              <Check className="h-4 w-4" />
              {create.isPending ? "Saving…" : "Looks right"}
            </Btn>
            <Btn variant="ghost" onClick={() => setDraft(null)} data-testid="button-cancel-note">Cancel</Btn>
          </div>
        </div>
      )}

      {savedCompetitor && (
        <div className="es-rise mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          <Swords className="h-4 w-4" />
          You mentioned {savedCompetitor}.{" "}
          <Link href="/compare" className="font-bold underline" data-testid="link-compare-competitor">
            See updated Compare battlecard
          </Link>
        </div>
      )}
      {savedDocHint && (
        <div className="es-rise mt-2 flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 ring-1 ring-blue-200">
          <FileText className="h-4 w-4" />
          {savedDocHint.ndaBlocked ? (
            <>Requested <b>{savedDocHint.name}</b> — NDA is missing. <Link href="/documents" className="font-bold underline">Send Standard NDA first</Link></>
          ) : (
            <>Ready to send <b>{savedDocHint.name}</b>. <Link href="/documents" className="font-bold underline">Draft &amp; send from Documents</Link></>
          )}
        </div>
      )}
    </div>
  );
}
