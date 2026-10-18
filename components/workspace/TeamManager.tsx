"use client";

/*
  Seats, members, and invitations for a workspace on a plan with team access.
  Place at: components/workspace/TeamManager.tsx
*/

import { useState } from "react";
import { Check, Copy, Plus, Trash2, UserMinus, Users } from "lucide-react";
import {
  createInvitation,
  removeMember,
  revokeInvitation,
  updateMemberRole,
} from "@/lib/workspace-client";
import type { Invitation, Member, TeamData, TeamRole } from "@/lib/workspace-data";

const ASSIGNABLE: TeamRole[] = ["viewer", "editor", "admin"];
const ROLE_LABEL: Record<Member["role"], string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  viewer: "Viewer",
};
const ROLE_HINT: Record<TeamRole, string> = {
  viewer: "Can view forms and responses.",
  editor: "Can create and edit forms.",
  admin: "Can edit forms and manage the team.",
};

const fieldCls =
  "h-[50px] rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#8a93a6] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

const daysLeft = (iso: string) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));

export default function TeamManager({ initial }: { initial: TeamData }) {
  const { seatLimit, canManage } = initial;
  const [members, setMembers] = useState<Member[]>(initial.members);
  const [invitations, setInvitations] = useState<Invitation[]>(initial.invitations);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("viewer");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [latestId, setLatestId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const latest = invitations.find((i) => i.id === latestId);
  const seatsReserved = members.length + invitations.length;

  const fail = (err: unknown, fallback: string) => setError(err instanceof Error ? err.message : fallback);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setStatus("");

    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    if (members.some((m) => m.email.toLowerCase() === value) || invitations.some((i) => i.email.toLowerCase() === value)) {
      setError("That person is already on your team or has a pending invitation.");
      return;
    }
    if (seatsReserved >= seatLimit) {
      setError(`All ${seatLimit} seats are in use. Remove someone or upgrade your plan to add more.`);
      return;
    }

    setBusy(true);
    try {
      const created = await createInvitation({ email: value, role });
      setInvitations((list) => [created, ...list]);
      setLatestId(created.id);
      setEmail("");
      setStatus("Invitation created. Copy the link and send it to them.");
    } catch (err) {
      fail(err, "Couldn't create the invitation. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (inv: Invitation) => {
    setError("");
    try {
      await navigator.clipboard.writeText(inv.link);
      setCopiedId(inv.id);
      setStatus("Link copied.");
      setTimeout(() => setCopiedId((id) => (id === inv.id ? null : id)), 2000);
    } catch {
      setError("Couldn't copy automatically. Select the link and copy it manually.");
    }
  };

  const revoke = async (inv: Invitation) => {
    setError("");
    setStatus("");
    try {
      await revokeInvitation(inv.id);
      setInvitations((list) => list.filter((i) => i.id !== inv.id));
      if (latestId === inv.id) setLatestId(null);
      setStatus(`Invitation for ${inv.email} was revoked.`);
    } catch (err) {
      fail(err, "Couldn't revoke the invitation.");
    }
  };

  const changeRole = async (m: Member, next: TeamRole) => {
    setError("");
    setStatus("");
    try {
      await updateMemberRole(m.id, next);
      setMembers((list) => list.map((x) => (x.id === m.id ? { ...x, role: next } : x)));
      setStatus(`${m.name} is now ${ROLE_LABEL[next]}.`);
    } catch (err) {
      fail(err, "Couldn't change that role.");
    }
  };

  const remove = async (m: Member) => {
    if (!window.confirm(`Remove ${m.name} from this workspace? They'll lose access straight away.`)) return;
    setError("");
    setStatus("");
    try {
      await removeMember(m.id);
      setMembers((list) => list.filter((x) => x.id !== m.id));
      setStatus(`${m.name} was removed.`);
    } catch (err) {
      fail(err, "Couldn't remove that person.");
    }
  };

  return (
    <div className="mt-10">
      <p className="flex items-center gap-2.5 text-base text-[#0b1437]" aria-live="polite">
        <Users className="size-5" aria-hidden />
        {members.length} of {seatLimit} seats
        {invitations.length > 0 && <span className="text-[#5b6478]">· {invitations.length} invited</span>}
      </p>

      {/* Members */}
      <ul className="mt-6 divide-y divide-[#e3e8f0] border-y border-[#e3e8f0]">
        {members.map((m) => {
          const editable = canManage && m.role !== "owner" && !m.isYou;
          return (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="min-w-0">
                <p className="truncate text-xl font-medium text-[#0b1437]">
                  {m.name}
                  {m.isYou && <span className="ml-2 text-sm font-normal text-[#5b6478]">(you)</span>}
                </p>
                {m.email && <p className="mt-1 truncate text-sm text-[#5b6478]">{m.email}</p>}
              </div>

              {editable ? (
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor={`role-${m.id}`}>
                    Role for {m.name}
                  </label>
                  <select
                    id={`role-${m.id}`}
                    value={m.role}
                    onChange={(e) => changeRole(m, e.target.value as TeamRole)}
                    className={`${fieldCls} h-11 py-0 pr-8 text-sm`}
                  >
                    {ASSIGNABLE.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => remove(m)}
                    aria-label={`Remove ${m.name}`}
                    className="grid size-11 place-items-center rounded-xl text-[#5b6478] transition hover:bg-white hover:text-red-600"
                  >
                    <UserMinus className="size-5" />
                  </button>
                </div>
              ) : (
                <p className="text-base text-[#0b1437]">{ROLE_LABEL[m.role]}</p>
              )}
            </li>
          );
        })}
      </ul>

      {/* Invite */}
      {canManage ? (
        <section aria-labelledby="invite-title" className="mt-10">
          <h2 id="invite-title" className="sr-only">
            Invite someone
          </h2>

          <form noValidate onSubmit={invite} className="flex flex-wrap items-start gap-4">
            <div className="w-full sm:w-[24.5rem]">
              <label htmlFor="invite-email" className="sr-only">
                Email address to invite
              </label>
              <input
                id="invite-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="Email address"
                aria-invalid={!!error}
                className={`${fieldCls} w-full`}
              />
            </div>

            <div>
              <label htmlFor="invite-role" className="sr-only">
                Role
              </label>
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as TeamRole)}
                className={`${fieldCls} w-44`}
              >
                {ASSIGNABLE.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-[50px] items-center gap-2.5 rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
            >
              <Plus className="size-5" aria-hidden /> {busy ? "Creating…" : "Create invitation"}
            </button>
          </form>
          <p className="mt-3 text-sm text-[#5b6478]">{ROLE_HINT[role]}</p>

          {/* The link for the invitation just created */}
          {latest && (
            <div className="mt-5 flex items-start gap-3">
              <label htmlFor="invite-link" className="sr-only">
                Invitation link for {latest.email}
              </label>
              <input
                id="invite-link"
                readOnly
                value={latest.link}
                onFocus={(e) => e.currentTarget.select()}
                className={`${fieldCls} w-full min-w-0 flex-1`}
              />
              <button
                type="button"
                onClick={() => copy(latest)}
                aria-label="Copy invitation link"
                className="grid size-[50px] shrink-0 place-items-center rounded-xl border border-[#e3e8f0] bg-white text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
              >
                {copiedId === latest.id ? <Check className="size-5 text-emerald-600" /> : <Copy className="size-5" />}
              </button>
            </div>
          )}

          {/* Pending invitations */}
          {invitations.length > 0 && (
            <div className="mt-8">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[#5b6478]">Pending invitations</h3>
              <ul className="mt-3 divide-y divide-[#e3e8f0] border-y border-[#e3e8f0]">
                {invitations.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0">
                      <p className="truncate text-base font-medium text-[#0b1437]">{inv.email}</p>
                      <p className="mt-0.5 text-sm text-[#5b6478]">
                        {ROLE_LABEL[inv.role]} ·{" "}
                        <span suppressHydrationWarning>
                          {daysLeft(inv.expiresAt) === 0 ? "expires today" : `expires in ${daysLeft(inv.expiresAt)} days`}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => copy(inv)}
                        className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#14246b] transition hover:bg-white"
                      >
                        {copiedId === inv.id ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link
                      </button>
                      <button
                        type="button"
                        onClick={() => revoke(inv)}
                        aria-label={`Revoke invitation for ${inv.email}`}
                        className="grid size-10 place-items-center rounded-lg text-[#5b6478] transition hover:bg-white hover:text-red-600"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 min-h-6" aria-live="polite">
            {error && (
              <p role="alert" className="text-sm font-medium text-red-600">
                {error}
              </p>
            )}
            {!error && status && <p className="text-sm font-medium text-emerald-700">{status}</p>}
          </div>

          <p className="mt-2 text-sm text-[#5b6478]">
            Invitations expire in seven days and work only for the invited email. No invitation emails are sent.
          </p>
        </section>
      ) : (
        <p className="mt-8 text-sm text-[#5b6478]">Only the owner and admins can invite people or change roles.</p>
      )}
    </div>
  );
}