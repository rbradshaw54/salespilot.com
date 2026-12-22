import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useToggleNoteFollowup, getListNotesQueryKey, getGetTodayBriefingQueryKey, type NoteItem } from "@workspace/api-client-react";
import { Check, Mail, CalendarClock } from "lucide-react";
import { Btn, Pill } from "@/components/kit";
import { day } from "@/lib/fmt";
import { cn } from "@/lib/utils";

export function useToggleDone() {
  const t = useToggleNoteFollowup();
  const qc = useQueryClient();
  return {
    pending: t.isPending,
    toggle: (id: number, done: boolean) => t.mutate({ id, data: { done } }, {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListNotesQueryKey() }); qc.invalidateQueries({ queryKey: getGetTodayBriefingQueryKey() }); },
    }),
  };
}

export function NoteRow({ n, onEmail, showAccount = true }: { n: NoteItem; onEmail: (id: number) => void; showAccount?: boolean }) {
  const { toggle, pending } = useToggleDone();
  return (
    <article className="group flex gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm" data-testid={`row-note-${n.id}`}>
      <div className="w-14 shrink-0 text-center">
        <div className="text-[10px] font-bold uppercase text-slate-400">{day(n.happenedOn).split(" ")[0]}</div>
        <div className="es-num text-xl font-extrabold leading-none text-slate-800">{day(n.happenedOn).split(" ")[1]?.replace(",", "")}</div>
        <div className="text-[10px] text-slate-400">{day(n.happenedOn).split(" ")[2]}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          {showAccount && <Link href={`/customers/${n.accountId}`} className="font-bold text-slate-800 hover:text-blue-700">{n.accountName}</Link>}
          {n.contactName && <span>with {n.contactName}</span>}
          {n.dealName && <Pill tone="blue">{n.dealName}</Pill>}
          {n.authorName && <span className="text-slate-400">· by {n.authorName}</span>}
        </div>
        <p className="mt-1 text-sm text-slate-700">{n.rawText}</p>
        {n.nextStep && (
          <div className={cn("mt-2 flex flex-wrap items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs", n.followupDone ? "bg-slate-50 text-slate-400 line-through" : n.followupOverdue ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900")}>
            <CalendarClock className="h-3.5 w-3.5" /><span className="font-semibold">{n.nextStep}</span>{n.nextStepDue && <span>· due {day(n.nextStepDue)}</span>}
            {!n.followupDone && n.followupOverdue && <Pill tone="red">Overdue</Pill>}
          </div>
        )}
      </div>
      {n.nextStep && (
        <div className="flex shrink-0 flex-col gap-1.5">
          <Btn size="sm" variant={n.followupDone ? "soft" : "outline"} disabled={pending} onClick={() => toggle(n.id, !n.followupDone)} data-testid={`button-done-${n.id}`}>
            <Check className="h-3.5 w-3.5" />{n.followupDone ? "Done" : "Mark done"}
          </Btn>
          <Btn size="sm" variant="ghost" onClick={() => onEmail(n.id)} data-testid={`button-email-${n.id}`}><Mail className="h-3.5 w-3.5" />Write the email</Btn>
        </div>
      )}
    </article>
  );
}
