import { useEffect, useRef, useState } from "react";
import { useDraftFollowupEmail, type EmailDraftResponse } from "@workspace/api-client-react";
import { Copy, Check, FileText, Mail, ExternalLink } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Btn, ErrorBox, Skel, Pill } from "@/components/kit";
import { errMsg } from "@/lib/fmt";

export function CopyBtn({ text, label = "Copy", testid }: { text: string; label?: string; testid?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Btn variant={ok ? "soft" : "outline"} size="sm" data-testid={testid ?? "button-copy"}
      onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1600); }}>
      {ok ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{ok ? "Copied" : label}
    </Btn>
  );
}

export function EmailDrawer({ noteId, onClose }: { noteId: number | null; onClose: () => void }) {
  const draft = useDraftFollowupEmail();
  const [data, setData] = useState<EmailDraftResponse | null>(null);
  const mutateRef = useRef(draft.mutate);
  mutateRef.current = draft.mutate;

  useEffect(() => {
    setData(null);
    if (noteId) mutateRef.current({ id: noteId }, { onSuccess: setData });
  }, [noteId]);

  const full = data ? `Subject: ${data.subject}\n\n${data.body}` : "";
  return (
    <Sheet open={!!noteId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto border-slate-200 bg-[#f8fafc] sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-lg font-extrabold text-slate-800"><Mail className="h-5 w-5 text-blue-600" />Follow-up email draft</SheetTitle>
          <SheetDescription>A draft for you to copy and send from your own inbox. SalesPilot never sends email.</SheetDescription>
        </SheetHeader>
        <div className="mt-5 space-y-4">
          {draft.isPending && <div className="space-y-2"><Skel className="h-5 w-2/3" /><Skel className="h-32 w-full" /></div>}
          {draft.isError && <ErrorBox message={errMsg(draft.error)} onRetry={() => noteId && draft.mutate({ id: noteId }, { onSuccess: setData })} />}
          {data && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="space-y-1 border-b border-slate-100 p-4 text-sm">
                  <div><span className="text-slate-400">To:</span> <b className="text-slate-800" data-testid="text-email-to">{data.toName}</b>{data.toEmail && <span className="text-slate-500"> &lt;{data.toEmail}&gt;</span>}</div>
                  <div><span className="text-slate-400">Subject:</span> <b className="text-slate-800" data-testid="text-email-subject">{data.subject}</b></div>
                </div>
                <pre className="whitespace-pre-wrap p-4 font-sans text-sm leading-relaxed text-slate-700" data-testid="text-email-body">{data.body}</pre>
                <div className="flex flex-wrap gap-2 border-t border-slate-100 p-3">
                  <CopyBtn text={full} label="Copy email" testid="button-copy-email" />
                  <CopyBtn text={data.body} label="Copy body only" testid="button-copy-body" />
                </div>
              </div>
              {data.referencedNewsHeadline && (
                <div className="text-xs text-slate-500">References news: {data.referencedNewsUrl
                  ? <a className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline" href={data.referencedNewsUrl} target="_blank" rel="noreferrer">{data.referencedNewsHeadline}<ExternalLink className="h-3 w-3" /></a>
                  : data.referencedNewsHeadline}</div>
              )}
              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Suggested documents</div>
                {data.suggestedDocuments.length === 0 ? <p className="text-sm text-slate-500">No documents suggested for this one.</p> : (
                  <div className="space-y-2">{data.suggestedDocuments.map((d) => (
                    <div key={d.id} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
                      <FileText className="mt-0.5 h-4 w-4 text-blue-600" />
                      <div className="flex-1"><div className="text-sm font-bold text-slate-800">{d.name} <span className="font-normal text-slate-400">{d.versionLabel}</span></div>{d.useWhen && <div className="text-xs text-slate-500">Use it when {d.useWhen}</div>}</div>
                      {d.ndaRequired && <Pill tone="yellow">NDA</Pill>}
                    </div>))}</div>
                )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
