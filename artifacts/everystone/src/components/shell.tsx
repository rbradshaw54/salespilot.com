import { type ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLogoutUser, type UserProfile } from "@workspace/api-client-react";
import { LogOut, Menu, X, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/fmt";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#2563eb" />
      <path d="M9 21.5 14.5 9h3L23 21.5" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinejoin="round" />
      <circle cx="16" cy="21.5" r="2.4" fill="#fde047" />
    </svg>
  );
}

const NAV = [
  ["/", "Today"], ["/notes", "Notes"], ["/customers", "Customers"], ["/contacts", "Contacts"], ["/deals", "Deals"],
  ["/documents", "Documents"], ["/compare", "Compare"], ["/watch", "Watch list"],
] as const;

export function Shell({ user, children }: { user: UserProfile; children: ReactNode }) {
  const [loc, setLoc] = useLocation();
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const logout = useLogoutUser();
  const items: [string, string][] = [...NAV.map((n) => [n[0], n[1]] as [string, string]), ...(user.role === "admin" ? [["/admin", "Admin Roll-Up"] as [string, string]] : [])];
  const active = (h: string) => (h === "/" ? loc === "/" : loc.startsWith(h));
  const signOut = () => logout.mutate(undefined, { onSettled: () => { qc.clear(); setLoc("/login"); } });

  return (
    <div className="min-h-[100dvh] bg-[#f8fafc]">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2" data-testid="link-home">
            <Mark className="h-7 w-7" />
            <div className="leading-none"><div className="text-[15px] font-extrabold tracking-tight text-slate-800">EveryStone</div><div className="text-[10px] font-medium text-slate-400">everystone.com</div></div>
          </Link>
          <nav className="hidden flex-1 items-center gap-0.5 overflow-x-auto lg:flex">
            {items.map(([h, l]) => (
              <Link key={h} href={h} data-testid={`nav-${l.toLowerCase().replace(/\s+/g, "-")}`}
                className={cn("relative whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-semibold transition-colors",
                  active(h) ? "text-blue-700" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800",
                  h === "/admin" && "ml-1 border border-blue-200 bg-blue-50/60")}>
                {l}
                {active(h) && <span className="absolute inset-x-2.5 -bottom-[11px] h-0.5 rounded-full bg-blue-600" />}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-0.5 pr-2 transition-colors hover:bg-slate-100" data-testid="button-user-menu">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-800 text-xs font-bold text-white">{initials(user.displayName)}</span>
                <span className="hidden text-left leading-tight sm:block"><span className="block text-xs font-bold text-slate-800">{user.displayName}</span><span className="block text-[10px] capitalize text-slate-400">{user.role === "admin" ? "Admin" : "Sales Professional"}</span></span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs text-slate-500">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setLoc("/profile")} data-testid="menu-profile"><UserRound className="mr-2 h-4 w-4" />My profile</DropdownMenuItem>
                <DropdownMenuItem onClick={signOut} data-testid="menu-signout"><LogOut className="mr-2 h-4 w-4" />Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <button className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen((o) => !o)} data-testid="button-mobile-nav">
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="es-rise grid grid-cols-2 gap-1 border-t border-slate-100 bg-white p-3 lg:hidden">
            {items.map(([h, l]) => (
              <Link key={h} href={h} onClick={() => setOpen(false)} className={cn("rounded-lg px-3 py-2 text-sm font-semibold", active(h) ? "bg-blue-50 text-blue-700" : "text-slate-600")}>{l}</Link>
            ))}
          </nav>
        )}
      </header>
      <main key={loc} className="es-rise mx-auto max-w-[1400px] px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
