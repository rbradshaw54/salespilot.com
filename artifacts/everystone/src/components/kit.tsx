import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { ExternalLink, AlertTriangle, RotateCw, Sparkles, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { type Tone, day } from "@/lib/fmt";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const toneCls: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  yellow: "bg-amber-50 text-amber-800 ring-amber-600/25",
  red: "bg-rose-50 text-rose-700 ring-rose-600/20",
  blue: "bg-blue-50 text-blue-700 ring-blue-600/20",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/15",
};
const dotCls: Record<Tone, string> = { green: "bg-emerald-500", yellow: "bg-amber-400", red: "bg-rose-500", blue: "bg-blue-600", slate: "bg-slate-400" };

export function Pill({ tone = "slate", children, dot, className, ...rest }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string; "data-testid"?: string }) {
  return (
    <span {...rest} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", toneCls[tone], className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotCls[tone])} />}
      {children}
    </span>
  );
}
export function Dot({ tone, title }: { tone: Tone; title?: string }) {
  return <span title={title} className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white", dotCls[tone])} />;
}

export function PageHeader({ eyebrow, title, sub, actions }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="es-rise mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-blue-600">{eyebrow}</div>}
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-800 sm:text-[28px]">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-slate-500">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, icon, right, children, className, pad = true }: { title?: ReactNode; icon?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn("rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(30,41,59,0.04)]", className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">{icon && <span className="text-blue-600">{icon}</span>}{title}</h2>
          {right}
        </header>
      )}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" | "danger" | "soft"; size?: "sm" | "md" };
export function Btn({ variant = "primary", size = "md", className, ...p }: BtnProps) {
  return (
    <button
      {...p}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm",
        variant === "primary" && "bg-blue-600 text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700",
        variant === "outline" && "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-slate-800",
        variant === "soft" && "bg-blue-50 text-blue-700 hover:bg-blue-100",
        variant === "danger" && "bg-rose-600 text-white hover:bg-rose-700",
        className,
      )}
    />
  );
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="es-rise flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200">{icon}</div>
      <div className="text-sm font-bold text-slate-800">{title}</div>
      {body && <div className="mt-1 max-w-sm text-sm text-slate-500">{body}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="es-rise flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 sm:flex-row sm:items-center" data-testid="status-error">
      <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
      <div className="flex-1 text-sm"><div className="font-bold text-rose-800">That didn't load.</div><div className="text-rose-700/80">{message ?? "The server didn't answer. Try again in a moment."}</div></div>
      {onRetry && <Btn variant="outline" size="sm" onClick={onRetry} data-testid="button-retry"><RotateCw className="h-3.5 w-3.5" />Retry</Btn>}
    </div>
  );
}

export function Skel({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-slate-200/70", className)} />;
}
export function SkelRows({ n = 4 }: { n?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-slate-100 bg-white p-3"><Skel className="h-8 w-8 rounded-full" /><div className="flex-1 space-y-1.5"><Skel className="h-3 w-1/3" /><Skel className="h-3 w-2/3" /></div></div>
      ))}
    </div>
  );
}

export function Source({ name, url, date, label = "Source" }: { name?: string | null; url?: string | null; date?: string | null; label?: string }) {
  if (!url) return <span className="text-xs italic text-slate-400">No source found{date ? ` · checked ${day(date)}` : ""}.</span>;
  let host = name;
  if (!host) { try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { host = url; } }
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-xs text-slate-500">
      {label}:
      <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline">{host}<ExternalLink className="h-3 w-3" /></a>
      {date && <span>· {day(date)}</span>}
    </span>
  );
}

export function Suggestion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-blue-100 bg-gradient-to-br from-blue-50/80 to-white p-3">
      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-blue-700"><Sparkles className="h-3 w-3" />{label} <span className="font-medium normal-case tracking-normal text-blue-500/80">— a suggestion, not a fact</span></div>
      <div className="text-sm text-slate-700">{children}</div>
    </div>
  );
}

export function Modal({ open, onOpenChange, title, description, children, wide }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-h-[90dvh] overflow-y-auto border-slate-200 bg-white", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold text-slate-800">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

export function PasswordInput({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={show ? "text" : "password"}
        className={cn("es-field !pr-10", className)}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        title={show ? "Hide password" : "Show password"}
        data-testid="button-toggle-password"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function Stat({ label, value, tone, sub }: { label: string; value: ReactNode; tone?: Tone; sub?: ReactNode }) {
  const bar: Record<Tone, string> = { green: "bg-emerald-500", yellow: "bg-amber-400", red: "bg-rose-500", blue: "bg-blue-600", slate: "bg-slate-300" };
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4">
      <span className={cn("absolute inset-y-0 left-0 w-1", bar[tone ?? "slate"])} />
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="es-num mt-1 text-xl font-extrabold text-slate-800">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function Seg<T extends string>({ value, onChange, options, testid }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; testid?: string }) {
  return (
    <div className="inline-flex flex-wrap gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5">
      {options.map((o) => (
        <button key={o.value} data-testid={`${testid ?? "seg"}-${o.value || "all"}`} onClick={() => onChange(o.value)}
          className={cn("rounded-md px-2.5 py-1 text-xs font-semibold transition-colors", value === o.value ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
