"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import ConfirmDialog from "./ConfirmDialog";
import { Card, PageHeader, PlanBadge, PLAN_LABEL, StatusBadge } from "./ui";
import type { PlanId, UserDetail } from "./types";

type Actions = {
  changePlan: (planId: PlanId, reason: string) => Promise<void>;
  suspend: (reason: string) => Promise<void>;
  restore: (reason: string) => Promise<void>;
  signOutEverywhere: (reason: string) => Promise<void>;
};

type Dialog = "plan" | "suspend" | "restore" | "signout" | null;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <dt className="text-[#5b6478]">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export default function UserDetailView({ user, actions }: { user: UserDetail; actions: Actions }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [newPlan, setNewPlan] = useState<PlanId>(user.plan);
  const close = () => setDialog(null);
  const pct = Math.min(100, Math.round((user.usage.used / Math.max(1, user.usage.limit)) * 100));
  const member = user.workspace.kind === "member" ? user.workspace : null;

  const btn = "rounded-lg border border-[#e3e8f0] px-4 py-2 text-sm font-medium hover:bg-[#f6f8fc]";

  return (
    <>
      <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-[#2a55d4] hover:underline">
        <ArrowLeft size={14} /> All users
      </Link>
      <PageHeader title={user.name || user.email} subtitle={user.email} actions={<StatusBadge suspended={user.suspended} />} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Profile and workspace">
          <dl className="divide-y divide-[#e3e8f0]">
            <Row label="Plan"><PlanBadge plan={user.plan} /></Row>
            <Row label="Workspace">
              {member ? (
                <>Member of <Link href={`/admin/users/${member.ownerUid}`} className="text-[#2a55d4] hover:underline">{member.ownerEmail}</Link></>
              ) : "Owner"}
            </Row>
            <Row label="Forms">{user.forms} of {user.formsLimit}</Row>
            <Row label="Joined">{user.joined}</Row>
            <Row label="Last sign-in">{user.lastSignIn}</Row>
          </dl>
        </Card>

        <Card title="Usage this month">
          <p className="text-sm">
            <span className="text-2xl font-bold text-[#14246b]">{user.usage.used.toLocaleString()}</span>
            <span className="text-[#5b6478]"> of {user.usage.limit.toLocaleString()} submissions</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#f6f8fc]">
            <div className={`h-full ${pct >= 90 ? "bg-[#dc2626]" : "bg-[#2a55d4]"}`} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-[#5b6478]">Counts only. Response contents are never shown here.</p>
        </Card>
      </div>

      <Card title="Actions" className="mt-4">
        <p className="mb-3 text-sm text-[#5b6478]">Every action needs a reason and is saved in the audit log.</p>
        <div className="flex flex-wrap gap-2">
          {member ? (
            <Link href={`/admin/users/${member.ownerUid}`} className={btn}>Change plan on the owner's page</Link>
          ) : (
            <button className={btn} onClick={() => { setNewPlan(user.plan); setDialog("plan"); }}>Change plan</button>
          )}
          <button className={btn} onClick={() => setDialog("signout")}>Sign out everywhere</button>
          {user.suspended ? (
            <button className={btn} onClick={() => setDialog("restore")}>Restore account</button>
          ) : (
            <button className="rounded-lg bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white hover:bg-red-700" onClick={() => setDialog("suspend")}>
              Suspend account
            </button>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={dialog === "plan"} onClose={close} confirmLabel="Change plan"
        title="Change plan"
        description="The new plan takes effect straight away in the customer app. For a temporary change, put the end date in the reason."
        onConfirm={(reason) => actions.changePlan(newPlan, reason)}
      >
        <label htmlFor="new-plan" className="text-sm font-medium">New plan</label>
        <select
          id="new-plan" value={newPlan} onChange={(e) => setNewPlan(e.target.value as PlanId)}
          className="mt-1 w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2 text-sm"
        >
          {(Object.keys(PLAN_LABEL) as PlanId[]).map((p) => (
            <option key={p} value={p}>{PLAN_LABEL[p]}</option>
          ))}
        </select>
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "suspend"} onClose={close} danger confirmWord="SUSPEND" confirmLabel="Suspend"
        title="Suspend this account?"
        description="They will be signed out and unable to sign in until restored."
        onConfirm={actions.suspend}
      />
      <ConfirmDialog
        open={dialog === "restore"} onClose={close} confirmWord="RESTORE" confirmLabel="Restore"
        title="Restore this account?"
        onConfirm={actions.restore}
      />
      <ConfirmDialog
        open={dialog === "signout"} onClose={close} confirmWord="SIGN OUT" confirmLabel="Sign out everywhere"
        title="Sign this user out everywhere?"
        description="All their sessions end. They can sign in again."
        onConfirm={actions.signOutEverywhere}
      />
    </>
  );
}