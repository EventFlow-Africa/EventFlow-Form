"use client";

import { useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import ConfirmDialog from "./ConfirmDialog";
import { Card, PageHeader } from "./ui";
import type { AdminRole, AdminRow, AdminsData } from "./types";

type Actions = {
  invite: (email: string, role: AdminRole) => Promise<{ link: string }>;
  resend: (inviteId: string) => Promise<{ link: string }>;
  revoke: (inviteId: string) => Promise<void>;
  setRole: (uid: string, role: AdminRole, reason: string) => Promise<void>;
  setStatus: (uid: string, status: "active" | "disabled", reason: string) => Promise<void>;
  remove: (uid: string, reason: string) => Promise<void>;
};

type Dialog = { kind: "role" | "disable" | "enable" | "remove"; admin: AdminRow } | null;

const ROLE_LABEL: Record<AdminRole, string> = { super_admin: "Super admin", admin: "Admin" };

export default function AdminsView({ data, actions }: { data: AdminsData; actions: Actions }) {
  const isSuper = data.me.role === "super_admin";
  const activeSupers = data.admins.filter((a) => a.role === "super_admin" && a.status === "active").length;

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("admin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [rowBusy, setRowBusy] = useState("");

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setLink(""); setCopied(false);
    try {
      const res = await actions.invite(email.trim().toLowerCase(), role);
      setLink(res.link);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function inviteAction(id: string, fn: (id: string) => Promise<void>) {
    setRowBusy(id);
        setError("");
    try { await fn(id); } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong."); }
    setRowBusy("");
  }

  async function resendInvite(id: string) {
    setRowBusy(id); setError(""); setCopied(false);
    try {
      const res = await actions.resend(id);
      setLink(res.link);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't resend the invitation.");
    }
    setRowBusy("");
  }

  const btn = "rounded-md px-2 py-1 text-xs font-medium hover:bg-[#f6f8fc] disabled:cursor-not-allowed disabled:opacity-40";
  const inputCls = "rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2 text-sm outline-none focus:border-[#2a55d4]";

  return (
    <>
      <PageHeader title="Admins" subtitle="People who can use this admin area." />

      <Card title="Invite an admin">
        <form onSubmit={sendInvite} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="invite-email" className="text-xs font-medium text-[#5b6478]">Email</label>
            <input
              id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com" className={`mt-1 w-full ${inputCls}`}
            />
          </div>
          <div>
            <label htmlFor="invite-role" className="text-xs font-medium text-[#5b6478]">Role</label>
            <select
              id="invite-role" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}
              className={`mt-1 block ${inputCls}`}
            >
              <option value="admin">Admin</option>
              {isSuper && <option value="super_admin">Super admin</option>}
            </select>
          </div>
          <button
            type="submit" disabled={busy}
            className="flex items-center gap-2 rounded-lg bg-[#14246b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b1437] disabled:opacity-60"
          >
            {busy && <Loader2 size={14} className="animate-spin" />} Send invite
          </button>
        </form>
        <p className="mt-2 text-xs text-[#5b6478]">
          They must sign in (or create a normal account) with this same email, then open the link. It works once and expires in 48 hours.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-[#dc2626]">{error}</p>}
        {link && (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
            <p className="font-medium text-emerald-800">Invitation created. If the email doesn't arrive, send them this link:</p>
            <div className="mt-2 flex items-center gap-2">
              <input readOnly value={link} aria-label="Invitation link" className="min-w-0 flex-1 rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-xs" />
              <button
                type="button" className="flex items-center gap-1 rounded-md bg-white px-2 py-1.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200"
                onClick={() => { void navigator.clipboard.writeText(link); setCopied(true); }}
              >
                <Copy size={12} /> {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        )}
      </Card>

      <Card title="Admins" className="mt-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className="py-2 pr-3 font-medium">Person</th>
                <th className="py-2 pr-3 font-medium">Role</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Last seen</th>
                <th className="py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {data.admins.map((a) => {
                const you = a.uid === data.me.uid;
                const lastSuper = a.role === "super_admin" && a.status === "active" && activeSupers <= 1;
                const locked = !isSuper || you; // nobody edits themselves; only super admins edit others
                return (
                  <tr key={a.uid} className="hover:bg-[#f6f8fc]">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium">{a.name || a.email}{you && <span className="ml-2 text-xs text-[#5b6478]">(you)</span>}</p>
                      <p className="text-xs text-[#5b6478]">{a.email}</p>
                    </td>
                    <td className="py-2.5 pr-3">{ROLE_LABEL[a.role]}</td>
                    <td className="py-2.5 pr-3">
                      {a.status === "active" ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Active</span>
                      ) : (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-[#dc2626]">Disabled</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-[#5b6478]">{a.lastSeen}</td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <button
                          className={btn} disabled={locked || lastSuper}
                          title={lastSuper ? "The last super admin can't be demoted" : undefined}
                          onClick={() => setDialog({ kind: "role", admin: a })}
                        >
                          {a.role === "super_admin" ? "Make admin" : "Make super admin"}
                        </button>
                        {a.status === "active" ? (
                          <button
                            className={btn} disabled={locked || lastSuper}
                            title={lastSuper ? "The last super admin can't be disabled" : undefined}
                            onClick={() => setDialog({ kind: "disable", admin: a })}
                          >
                            Disable
                          </button>
                        ) : (
                          <button className={btn} disabled={locked} onClick={() => setDialog({ kind: "enable", admin: a })}>Enable</button>
                        )}
                        <button
                          className={`${btn} text-[#dc2626]`} disabled={locked || lastSuper}
                          title={lastSuper ? "The last super admin can't be removed" : undefined}
                          onClick={() => setDialog({ kind: "remove", admin: a })}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!isSuper && (
          <p className="mt-3 text-xs text-[#5b6478]">Only super admins can change roles, disable or remove admins.</p>
        )}
      </Card>

      <Card title="Pending invitations" className="mt-4">
        {data.invites.length === 0 ? (
          <p className="py-4 text-center text-sm text-[#5b6478]">No pending invitations.</p>
        ) : (
          <ul className="divide-y divide-[#e3e8f0]">
            {data.invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.email}</p>
                  <p className="text-xs text-[#5b6478]">{ROLE_LABEL[i.role]} · invited by {i.invitedBy} · expires {i.expires}</p>
                </div>
                <div className="flex gap-1">
                  <button className={btn} disabled={rowBusy === i.id} onClick={() => void resendInvite(i.id)}>Resend</button>
                  <button className={`${btn} text-[#dc2626]`} disabled={rowBusy === i.id} onClick={() => void inviteAction(i.id, actions.revoke)}>Revoke</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={dialog?.kind === "role"} onClose={() => setDialog(null)}
        confirmLabel={dialog?.admin.role === "super_admin" ? "Make admin" : "Make super admin"}
        title={`Change role for ${dialog?.admin.email ?? ""}?`}
        description={dialog?.admin.role === "super_admin"
          ? "They will lose the ability to manage admins, delete forms and change platform settings."
          : "Super admins can manage admins, delete forms and change platform settings."}
        onConfirm={(reason) => actions.setRole(dialog!.admin.uid, dialog!.admin.role === "super_admin" ? "admin" : "super_admin", reason)}
      />
      <ConfirmDialog
        open={dialog?.kind === "disable"} onClose={() => setDialog(null)} danger confirmLabel="Disable"
        title={`Disable ${dialog?.admin.email ?? ""}?`}
        description="They keep their normal account but lose all admin access."
        onConfirm={(reason) => actions.setStatus(dialog!.admin.uid, "disabled", reason)}
      />
      <ConfirmDialog
        open={dialog?.kind === "enable"} onClose={() => setDialog(null)} confirmLabel="Enable"
        title={`Enable ${dialog?.admin.email ?? ""}?`}
        onConfirm={(reason) => actions.setStatus(dialog!.admin.uid, "active", reason)}
      />
      <ConfirmDialog
        open={dialog?.kind === "remove"} onClose={() => setDialog(null)} danger confirmWord="REMOVE" confirmLabel="Remove admin"
        title={`Remove ${dialog?.admin.email ?? ""}?`}
        description="Their admin record is deleted. They would need a new invitation to come back."
        onConfirm={(reason) => actions.remove(dialog!.admin.uid, reason)}
      />
    </>
  );
}