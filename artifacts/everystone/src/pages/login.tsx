import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useLoginUser, useListDemoAccounts, useGetPublicStats,
  getListDemoAccountsQueryKey, getGetCurrentUserQueryKey, getGetPublicStatsQueryKey,
} from "@workspace/api-client-react";
import { ArrowRight, ShieldCheck, Radio, MessageSquareText, Newspaper, Shield, BarChart3, Globe2 } from "lucide-react";
import { Mark } from "@/components/shell";
import { Btn, Field, Skel, Pill } from "@/components/kit";
import { errMsg, initials } from "@/lib/fmt";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [, setLoc] = useLocation();
  const qc = useQueryClient();
  const login = useLoginUser();
  const demos = useListDemoAccounts({ query: { queryKey: getListDemoAccountsQueryKey(), retry: false } });
  const stats = useGetPublicStats({ query: { queryKey: getGetPublicStatsQueryKey(), retry: false } });

  const signIn = (e: string, p: string) => {
    setErr(null);
    login.mutate({ data: { email: e, password: p } }, {
      onSuccess: (u) => { qc.setQueryData(getGetCurrentUserQueryKey(), u); setLoc("/"); },
      onError: (x) => setErr(errMsg(x, "That email and password didn't match.")),
    });
  };

  return (
    <div className="grid min-h-[100dvh] bg-[#f8fafc] lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#1e293b] p-10 text-slate-100 lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)", backgroundSize: "36px 36px" }} />
        <div className="pointer-events-none absolute -right-24 top-1/3 h-96 w-96 rounded-full border border-blue-400/20" />
        <div className="pointer-events-none absolute -right-8 top-[42%] h-64 w-64 rounded-full border border-blue-400/30" />
        <div className="pointer-events-none absolute right-16 top-[52%] h-24 w-24 rounded-full bg-blue-600/30 blur-2xl" />

        <div className="relative flex items-center gap-2.5"><Mark className="h-8 w-8" /><span className="text-lg font-extrabold">SalesPilot</span></div>

        <div className="relative mt-8 max-w-md">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-blue-200 ring-1 ring-white/10"><Radio className="h-3.5 w-3.5" />Autonomous Systems · Xense + Now!</div>
          <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight">One sentence after the call.<br /><span className="text-blue-400">Everything else, filed.</span></h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">Verified facts. Responsive buyers. Honest forecasts — no guessed probabilities, no auto-spam.</p>

          {/* G12: Global Xense Devices Deployed Counter */}
          <div className="mt-5 flex items-center gap-4 rounded-xl border border-blue-400/25 bg-blue-500/10 px-4 py-3.5 backdrop-blur-sm" data-testid="card-global-devices">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/30">
              <Globe2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="es-num text-2xl font-extrabold tracking-tight text-white" data-testid="text-global-devices-count">
                  {stats.data ? stats.data.globalDevicesDeployed.toLocaleString() : "14,820"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Live
                </span>
              </div>
              <div className="text-xs font-semibold text-blue-100">{stats.data?.globalDevicesLabel ?? "Xense sensors deployed worldwide"}</div>
              <div className="text-[11px] text-slate-400">{stats.data?.globalDevicesRegions ?? "North America · EMEA · APAC"}</div>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20"><MessageSquareText className="h-4 w-4" /></div>
              <div>
                <div className="text-sm font-bold text-white">One-sentence quick notes</div>
                <div className="text-xs text-slate-400">Dates and files customer calls automatically with follow-up reminders.</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20"><Newspaper className="h-4 w-4" /></div>
              <div>
                <div className="text-sm font-bold text-white">Verified news &amp; shared battlecards</div>
                <div className="text-xs text-slate-400">Every customer and competitor fact carries a source link and check date.</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20"><Shield className="h-4 w-4" /></div>
              <div>
                <div className="text-sm font-bold text-white">NDA &amp; approval guardrails</div>
                <div className="text-xs text-slate-400">Confidential datasheets and draft agreements stay blocked until cleared.</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20"><BarChart3 className="h-4 w-4" /></div>
              <div>
                <div className="text-sm font-bold text-white">Admin monthly roll-up</div>
                <div className="text-xs text-slate-400">Honest monthly sales, Commit totals, and rep activity without guessed probabilities.</div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative mt-auto pt-8 text-xs text-slate-500">Internal use only · salespilot.com</div>
      </aside>

      <main className="flex items-center justify-center p-5 sm:p-10">
        <div className="es-rise w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 lg:hidden"><Mark className="h-8 w-8" /><span className="text-lg font-extrabold text-slate-800">SalesPilot</span></div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-800">Sign in to salespilot.com</h2>
          <p className="mt-1 text-sm text-slate-500">Use your work email.</p>
          <form className="mt-6 space-y-3" onSubmit={(e) => { e.preventDefault(); signIn(email, password); }}>
            <Field label="Email"><input type="email" required className="es-field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" data-testid="input-email" /></Field>
            <Field label="Password"><input type="password" required className="es-field" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" data-testid="input-password" /></Field>
            {err && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200" data-testid="status-login-error">{err}</div>}
            <Btn type="submit" className="h-10 w-full" disabled={login.isPending} data-testid="button-login">{login.isPending ? "Signing in…" : <>Sign in <ArrowRight className="h-4 w-4" /></>}</Btn>
          </form>

          <div className="mt-8">
            <div className="mb-3 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400"><span className="h-px flex-1 bg-slate-200" />Test profiles · one click<span className="h-px flex-1 bg-slate-200" /></div>
            {demos.isLoading && <div className="space-y-2"><Skel className="h-14" /><Skel className="h-14" /></div>}
            {demos.isError && <p className="text-center text-xs text-slate-400">Test profiles aren't available right now.</p>}
            <div className="es-stagger space-y-2">
              {demos.data?.map((d) => (
                <button key={d.email} onClick={() => { setEmail(d.email); setPassword(d.passwordHint); signIn(d.email, d.passwordHint); }} disabled={login.isPending}
                  className="group flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md disabled:opacity-60" data-testid={`button-demo-${d.email}`}>
                  <span className={`grid h-10 w-10 place-items-center rounded-full text-sm font-bold ${d.role === "admin" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700"}`}>{initials(d.displayName)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-bold text-slate-800">{d.displayName}{d.role === "admin" ? <Pill tone="blue"><ShieldCheck className="h-3 w-3" />Admin</Pill> : <Pill tone="slate">Sales</Pill>}</span>
                    <span className="block truncate text-xs text-slate-500">{d.title} · {d.territory}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
