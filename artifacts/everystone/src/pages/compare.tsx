import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetComparisonMatrix, useUpsertComparisonFact, getGetComparisonMatrixQueryKey, type ComparisonFact, type UserProfile } from "@workspace/api-client-react";
import { Swords, Pencil, Lock, MessageSquareQuote, HelpCircle, ExternalLink } from "lucide-react";
import { PageHeader, Panel, ErrorBox, Skel, Empty, Pill, Btn, Modal, Field, Source } from "@/components/kit";
import { useToast } from "@/hooks/use-toast";
import { day, errMsg } from "@/lib/fmt";

type EditTarget = { accountId: number | null; attribute: string; fact?: ComparisonFact; label: string };

export default function Compare({ user }: { user: UserProfile }) {
  const isAdmin = user.role === "admin";
  const q = useGetComparisonMatrix({ query: { queryKey: getGetComparisonMatrixQueryKey() } });
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const m = q.data;

  const Cell = ({ fact, accountId, attribute, label }: { fact?: ComparisonFact; accountId: number | null; attribute: string; label: string }) => (
    <td className="group relative border-l border-slate-100 p-3 align-top">
      {fact ? (
        <div>
          <div className={`text-sm ${fact.placeholder ? "italic text-slate-400" : "text-slate-800"}`}>{fact.value}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1">{fact.confidential && <Pill tone="slate"><Lock className="h-3 w-3" />Internal</Pill>}{fact.placeholder && <Pill tone="yellow">Unverified</Pill>}</div>
          <div className="mt-1">{fact.sourceUrl ? <a href={fact.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-600 hover:underline">source<ExternalLink className="h-2.5 w-2.5" /></a> : <span className="text-[11px] italic text-slate-400">no source</span>}<span className="text-[11px] text-slate-400"> · checked {day(fact.checkedOn)}</span></div>
        </div>
      ) : <span className="text-xs italic text-slate-400">Nothing verified found.</span>}
      {isAdmin && <button onClick={() => setEdit({ accountId, attribute, fact, label })} className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-md bg-white text-slate-400 opacity-0 ring-1 ring-slate-200 transition-opacity hover:text-blue-600 group-hover:opacity-100" data-testid={`button-edit-fact-${accountId ?? "us"}-${attribute}`}><Pencil className="h-3 w-3" /></button>}
    </td>
  );

  return (
    <div>
      <PageHeader eyebrow="Shared" title="Compare" sub="Autonomous Systems (Xense + Now!) side by side with the competition. Every claim carries its source and check date." />
      {q.isLoading ? <Skel className="h-96 w-full" /> : q.isError ? <ErrorBox message={errMsg(q.error)} onRetry={() => q.refetch()} /> : !m || !m.competitors.length ? (
        <Empty icon={<Swords className="h-5 w-5" />} title="No competitors set up yet." />
      ) : (
        <div className="space-y-6">
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="sticky left-0 z-10 w-44 bg-slate-50 p-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">Attribute</th>
                  <th className="border-l border-slate-100 bg-blue-600 p-3 text-sm font-extrabold text-white">Autonomous Systems<div className="text-[11px] font-medium text-blue-100">Xense + Now!</div></th>
                  {m.competitors.map((c) => (
                    <th key={c.id} className="border-l border-slate-100 bg-slate-50 p-3 align-top">
                      <button onClick={() => setFocus(focus === c.id ? null : c.id)} className="text-left text-sm font-extrabold text-slate-800 hover:text-blue-700" data-testid={`button-focus-${c.id}`}>{c.name}</button>
                      {c.watched && <Pill tone="blue" className="ml-1">Watched</Pill>}
                      <div className="mt-0.5"><Source url={c.aboutSourceUrl} label="About" /></div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.attributes.map((attr) => (
                  <tr key={attr} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                    <th className="sticky left-0 z-10 bg-white p-3 align-top text-xs font-bold text-slate-700">{attr}</th>
                    <Cell fact={m.ourFacts.find((f) => f.attribute === attr)} accountId={null} attribute={attr} label="Autonomous Systems" />
                    {m.competitors.map((c) => <Cell key={c.id} fact={m.competitorFacts.find((f) => f.accountId === c.id && f.attribute === attr)} accountId={c.id} attribute={attr} label={c.name} />)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {m.competitors.filter((c) => !focus || c.id === focus).map((c) => {
              const pts = m.points.filter((p) => p.accountId === c.id).sort((a, b) => a.position - b.position);
              const group = (side: string) => pts.filter((p) => p.side.toLowerCase().includes(side));
              return (
                <Panel key={c.id} title={`Talking points vs ${c.name}`} icon={<MessageSquareQuote className="h-4 w-4" />}>
                  {c.about && <p className="mb-3 text-sm text-slate-600">{c.about}</p>}
                  {pts.length === 0 ? <p className="text-sm text-slate-500">No talking points recorded.</p> : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[["strength", "Their strengths", "red"], ["weak", "Their weaknesses", "green"]].map(([k, l, t]) => (
                        <div key={k}>
                          <div className={`mb-1.5 text-[11px] font-bold uppercase tracking-wider ${t === "red" ? "text-rose-600" : "text-emerald-700"}`}>{l}</div>
                          <ul className="space-y-2">{group(k).map((p) => (
                            <li key={p.id} className="rounded-lg bg-slate-50 p-2.5 text-sm text-slate-700">{p.point}
                              {p.whatToSay && <div className="mt-1.5 border-l-2 border-blue-300 pl-2 text-xs text-slate-600"><span className="font-bold text-blue-700">{p.confirmFirst ? "Ask first: " : "Say first: "}</span>{p.whatToSay}</div>}
                              {p.confirmFirst && <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-700"><HelpCircle className="h-3 w-3" />Confirm with the customer before claiming</div>}
                            </li>))}
                            {group(k).length === 0 && <li className="text-xs text-slate-400">None recorded.</li>}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                  {pts.filter((p) => !/strength|weak/i.test(p.side)).length > 0 && (
                    <ul className="mt-3 space-y-1.5">{pts.filter((p) => !/strength|weak/i.test(p.side)).map((p) => <li key={p.id} className="text-sm text-slate-700"><Pill tone="blue" className="mr-1.5 capitalize">{p.side}</Pill>{p.point}{p.whatToSay && <span className="text-slate-500"> — {p.whatToSay}</span>}</li>)}</ul>
                  )}
                </Panel>
              );
            })}
          </div>
        </div>
      )}
      {edit && <FactEditor target={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function FactEditor({ target, onClose }: { target: EditTarget; onClose: () => void }) {
  const [f, setF] = useState({ value: target.fact?.value ?? "", sourceUrl: target.fact?.sourceUrl ?? "", confidential: target.fact?.confidential ?? false, placeholder: target.fact?.placeholder ?? false });
  const up = useUpsertComparisonFact();
  const qc = useQueryClient();
  const { toast } = useToast();
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={`${target.label} · ${target.attribute}`} description="Saving stamps today's date as the check date.">
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); up.mutate({ data: { accountId: target.accountId, attribute: target.attribute, value: f.value, sourceUrl: f.sourceUrl || null, confidential: f.confidential, placeholder: f.placeholder } }, {
        onSuccess: () => { toast({ title: "Fact saved" }); qc.invalidateQueries({ queryKey: getGetComparisonMatrixQueryKey() }); onClose(); }, onError: (x) => toast({ title: "Not saved", description: errMsg(x), variant: "destructive" }) }); }}>
        <Field label="Value"><textarea required rows={3} className="es-field" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} data-testid="input-fact-value" /></Field>
        <Field label="Source link"><input type="url" className="es-field" value={f.sourceUrl} onChange={(e) => setF({ ...f, sourceUrl: e.target.value })} data-testid="input-fact-source" /></Field>
        <div className="flex flex-wrap gap-4 text-sm text-slate-700">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.confidential} onChange={(e) => setF({ ...f, confidential: e.target.checked })} data-testid="checkbox-fact-confidential" />Internal only</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.placeholder} onChange={(e) => setF({ ...f, placeholder: e.target.checked })} data-testid="checkbox-fact-placeholder" />Not yet verified</label>
        </div>
        <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" disabled={up.isPending} data-testid="button-save-fact">Save fact</Btn></div>
      </form>
    </Modal>
  );
}
