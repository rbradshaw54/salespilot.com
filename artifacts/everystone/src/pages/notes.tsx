import { useState } from "react";
import { useListNotes, getListNotesQueryKey } from "@workspace/api-client-react";
import { Search, NotebookPen } from "lucide-react";
import { PageHeader, Empty, ErrorBox, SkelRows, Seg } from "@/components/kit";
import { QuickNote } from "@/components/quick-note";
import { NoteRow } from "@/components/note-row";
import { EmailDrawer } from "@/components/email-drawer";
import { errMsg } from "@/lib/fmt";

export default function Notes() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"" | "open" | "overdue">("");
  const [emailFor, setEmailFor] = useState<number | null>(null);
  const params = search ? { search } : undefined;
  const q = useListNotes(params, { query: { queryKey: getListNotesQueryKey(params) } });
  const rows = (q.data ?? []).filter((n) => filter === "" ? true : filter === "open" ? n.nextStep && !n.followupDone : n.followupOverdue && !n.followupDone);

  return (
    <div>
      <PageHeader eyebrow="Conversation log" title="Notes" sub="Every conversation, dated and filed. Saved notes are permanent — only the follow-up can be marked done." />
      <div className="mb-6"><QuickNote /></div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="es-field !pl-9" placeholder="Search notes, companies, people…" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search-notes" /></div>
        <Seg value={filter} onChange={(v) => setFilter(v as "" | "open" | "overdue")} testid="filter-notes" options={[{ value: "", label: "All" }, { value: "open", label: "Open follow-ups" }, { value: "overdue", label: "Overdue" }]} />
      </div>
      {q.isLoading ? <SkelRows n={5} /> : q.isError ? <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
        <Empty icon={<NotebookPen className="h-5 w-5" />} title={search ? "No notes match that." : "No notes yet."} body="Type one sentence above after your next call." />
      ) : <div className="es-stagger space-y-2">{rows.map((n) => <NoteRow key={n.id} n={n} onEmail={setEmailFor} />)}</div>}
      <EmailDrawer noteId={emailFor} onClose={() => setEmailFor(null)} />
    </div>
  );
}
