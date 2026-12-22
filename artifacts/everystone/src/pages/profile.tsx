import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateMyProfile, useLogoutUser, getGetCurrentUserQueryKey, type UserProfile } from "@workspace/api-client-react";
import { LogOut, Save, ShieldCheck } from "lucide-react";
import { PageHeader, Panel, Field, Btn, Pill } from "@/components/kit";
import { useToast } from "@/hooks/use-toast";
import { day, errMsg, initials } from "@/lib/fmt";

export default function Profile({ user }: { user: UserProfile }) {
  const [f, setF] = useState({ displayName: user.displayName, title: user.title ?? "", territory: user.territory ?? "", phone: user.phone ?? "" });
  const upd = useUpdateMyProfile();
  const logout = useLogoutUser();
  const qc = useQueryClient();
  const [, setLoc] = useLocation();
  const { toast } = useToast();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Account" title="My profile" />
      <div className="grid gap-6 md:grid-cols-[240px_1fr]">
        <Panel>
          <div className="flex flex-col items-center text-center">
            <span className="grid h-20 w-20 place-items-center rounded-2xl bg-slate-800 text-2xl font-extrabold text-white">{initials(user.displayName)}</span>
            <div className="mt-3 font-bold text-slate-800" data-testid="text-profile-name">{user.displayName}</div>
            <div className="text-xs text-slate-500">{user.email}</div>
            <div className="mt-2">{user.role === "admin" ? <Pill tone="blue"><ShieldCheck className="h-3 w-3" />Admin</Pill> : <Pill>Sales Professional</Pill>}</div>
            <div className="mt-3 text-[11px] text-slate-400">Member since {day(user.createdAt)} · {user.active ? "Active" : "Inactive"}</div>
            <Btn variant="outline" size="sm" className="mt-4 w-full" onClick={() => logout.mutate(undefined, { onSettled: () => { qc.clear(); setLoc("/login"); } })} data-testid="button-signout"><LogOut className="h-3.5 w-3.5" />Sign out</Btn>
          </div>
        </Panel>
        <Panel title="Details">
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); upd.mutate({ data: f }, {
            onSuccess: (u) => { qc.setQueryData(getGetCurrentUserQueryKey(), u); toast({ title: "Profile saved" }); },
            onError: (x) => toast({ title: "Not saved", description: errMsg(x), variant: "destructive" }) }); }}>
            <Field label="Display name"><input className="es-field" required value={f.displayName} onChange={set("displayName")} data-testid="input-displayName" /></Field>
            <Field label="Title"><input className="es-field" value={f.title} onChange={set("title")} data-testid="input-title" /></Field>
            <Field label="Territory"><input className="es-field" value={f.territory} onChange={set("territory")} data-testid="input-territory" /></Field>
            <Field label="Phone"><input className="es-field" value={f.phone} onChange={set("phone")} data-testid="input-phone" /></Field>
            <div className="sm:col-span-2"><Btn type="submit" disabled={upd.isPending} data-testid="button-save-profile"><Save className="h-4 w-4" />{upd.isPending ? "Saving…" : "Save changes"}</Btn></div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
