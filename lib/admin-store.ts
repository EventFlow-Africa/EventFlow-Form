import { createHash, randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import type { Session } from "./session";
import { sendAdminInviteEmail } from "./admin-mail";
import { getPlatformSettings } from "./platform-settings";
import type { PlatformSettings } from "@/components/admin/types";
import { writeAudit, type AdminContext, type AdminRole } from "./admin";
import { adminAuth, adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { expiryFor, isDurationId, isPlanId, planOf, type PlanId } from "./admin-plans";

const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;

export function cleanReason(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length < 5) throw new HttpError(400, "Please give a reason (at least 5 characters).");
  return s.slice(0, 500);
}

function cleanUid(v: unknown): string {
  if (typeof v !== "string" || !UID_RE.test(v)) throw new HttpError(400, "Invalid user.");
  return v;
}

async function loadUser(uid: string) {
  const snap = await adminDb.collection("users").doc(uid).get();
  if (!snap.exists) throw new HttpError(404, "User not found.");
  return snap;
}

/**
 * The ONE place a workspace's plan is written. Admin screens call it now;
 * future payment code can call it too (and write its own audit entry).
 */
export async function setWorkspacePlan(
  workspaceId: string,
  planId: PlanId,
  expiresAt: Date | null = null,
): Promise<{ from: PlanId; to: PlanId }> {
  if (!isPlanId(planId)) throw new HttpError(400, "Unknown plan.");
  const snap = await loadUser(cleanUid(workspaceId));
  const from = planOf(snap.get("plan"));
  await snap.ref.update({
    plan: planId,
    planChangedAt: FieldValue.serverTimestamp(),
    planExpiresAt: expiresAt ? Timestamp.fromDate(expiresAt) : FieldValue.delete(),
  });
  return { from, to: planId };
}

/** "2026-12-31" -> the last moment of that day in Lagos time. Empty = no end date. */
function cleanEndDate(v: unknown): Date | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, "Choose a valid end date.");
  const d = new Date(`${v}T23:59:59+01:00`);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, "Choose a valid end date.");
  if (d.getTime() < Date.now()) throw new HttpError(400, "The end date must be today or later.");
  if (d.getTime() > Date.now() + 5 * 366 * 86_400_000) throw new HttpError(400, "That end date is too far away.");
  return d;
}

export async function changeUserPlan(
  admin: AdminContext, uid: unknown, planId: unknown, durationRaw: unknown, reasonRaw: unknown,
) {
  const id = cleanUid(uid);
  const reason = cleanReason(reasonRaw);
  if (!isPlanId(planId)) throw new HttpError(400, "Unknown plan.");
  // Free never expires. Paid plans need a duration ("none" means no end date).
  const duration = planId === "free" ? "none" : durationRaw;
  if (!isDurationId(duration)) throw new HttpError(400, "Choose how long the plan lasts.");

  const snap = await loadUser(id);
  const wsId = snap.get("workspaceId");
  if (typeof wsId === "string" && wsId && wsId !== id) {
    throw new HttpError(400, "This person is a member of another workspace. Change the plan on the owner's page.");
  }

  const expiresAt = expiryFor(duration);
  const { from, to } = await setWorkspacePlan(id, planId, expiresAt);
  const email = String(snap.get("email") ?? "");
  const until = expiresAt ? ` until ${expiresAt.toISOString().slice(0, 10)}` : "";
  await writeAudit(admin, {
    action: "plan.change",
    targetType: "user",
    targetId: id,
    summary: `Changed plan ${from} → ${to}${until} for ${email}`,
    reason,
    meta: { from, to, targetEmail: email, expires: expiresAt ? expiresAt.toISOString() : "none" },
  });
  return { from, to };
}

/** Moves workspaces whose timed plan has ended back to Free. Called by the cron route. */
export async function expireDuePlans(): Promise<number> {
  const snap = await adminDb
    .collection("users")
    .where("planExpiresAt", "<=", Timestamp.now())
    .limit(200)
    .get();
  const system: AdminContext = { uid: "system", email: "system", name: "System", role: "admin", authTime: 0 };
  let n = 0;
  for (const d of snap.docs) {
    const from = planOf(d.get("plan"));
    if (from === "free") {
      await d.ref.update({ planExpiresAt: FieldValue.delete() });
      continue;
    }
    await d.ref.update({
      plan: "free",
      planChangedAt: FieldValue.serverTimestamp(),
      planExpiresAt: FieldValue.delete(),
    });
    await writeAudit(system, {
      action: "plan.change", targetType: "user", targetId: d.id,
      summary: `Plan ${from} expired, moved to free for ${String(d.get("email") ?? "")}`,
      reason: "Subscription period ended",
      meta: { from, to: "free", targetEmail: String(d.get("email") ?? ""), expires: "expired" },
    });
    n++;
  }
  return n;
}

async function assertSuspendable(admin: AdminContext, uid: string) {
  if (uid === admin.uid) throw new HttpError(400, "You can't suspend your own account.");
  const adminDoc = await adminDb.collection("admins").doc(uid).get();
  if (adminDoc.exists && adminDoc.get("status") === "active") {
    throw new HttpError(400, "This person is an admin. Remove their admin access first.");
  }
}

export async function suspendUser(admin: AdminContext, uid: unknown, reasonRaw: unknown) {
  const id = cleanUid(uid);
  const reason = cleanReason(reasonRaw);
  const snap = await loadUser(id);
  await assertSuspendable(admin, id);

  await adminAuth.updateUser(id, { disabled: true });
  await adminAuth.revokeRefreshTokens(id);
  await snap.ref.set({ suspended: true, suspendedAt: FieldValue.serverTimestamp() }, { merge: true });

  const email = String(snap.get("email") ?? "");
  await writeAudit(admin, {
    action: "user.suspend", targetType: "user", targetId: id,
    summary: `Suspended ${email}`, reason, meta: { targetEmail: email },
  });
}

export async function restoreUser(admin: AdminContext, uid: unknown, reasonRaw: unknown) {
  const id = cleanUid(uid);
  const reason = cleanReason(reasonRaw);
  const snap = await loadUser(id);

  await adminAuth.updateUser(id, { disabled: false });
  await snap.ref.set({ suspended: false }, { merge: true });

  const email = String(snap.get("email") ?? "");
  await writeAudit(admin, {
    action: "user.restore", targetType: "user", targetId: id,
    summary: `Restored ${email}`, reason, meta: { targetEmail: email },
  });
}

export async function signOutUser(admin: AdminContext, uid: unknown, reasonRaw: unknown) {
  const id = cleanUid(uid);
  const reason = cleanReason(reasonRaw);
  const snap = await loadUser(id);

  await adminAuth.revokeRefreshTokens(id);

  const email = String(snap.get("email") ?? "");
  await writeAudit(admin, {
    action: "user.signout", targetType: "user", targetId: id,
    summary: `Signed ${email} out everywhere`, reason, meta: { targetEmail: email },
  });
}


/* ---------- admin management ---------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVITE_ID_RE = /^[a-f0-9]{64}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
const INVITE_TTL_MS = 48 * 3600 * 1000;
const INVALID_INVITE = "This invitation is invalid or has expired.";

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

function cleanRole(v: unknown): AdminRole {
  if (v === "admin" || v === "super_admin") return v;
  throw new HttpError(400, "Unknown role.");
}

const activeSupersQuery = () =>
  adminDb.collection("admins").where("role", "==", "super_admin").where("status", "==", "active");

/** Replaces any older invitation for the same email, stores the new one (by token hash), and tries to email it. */
async function createInvite(admin: AdminContext, email: string, role: AdminRole, baseUrl: string) {
  const old = await adminDb.collection("admin_invites").where("email", "==", email).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));

  const token = randomBytes(24).toString("base64url");
  await adminDb.collection("admin_invites").doc(hashToken(token)).set({
    email,
    role,
    invitedBy: admin.uid,
    invitedByEmail: admin.email,
    expiresAt: Timestamp.fromMillis(Date.now() + INVITE_TTL_MS),
    createdAt: FieldValue.serverTimestamp(),
  });

  const link = `${baseUrl}/admin/accept?token=${token}`;
  const emailed = await sendAdminInviteEmail(email, link, admin.email).catch(() => false);
  return { link, emailed };
}

export async function inviteAdmin(admin: AdminContext, emailRaw: unknown, roleRaw: unknown, baseUrl: string) {
  const email = typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, "Enter a valid email address.");
  const role = cleanRole(roleRaw);
  if (role === "super_admin" && admin.role !== "super_admin") {
    throw new HttpError(403, "Only a super admin can invite another super admin.");
  }

  const existing = await adminDb.collection("admins").where("email", "==", email).limit(1).get();
  if (!existing.empty && existing.docs[0].get("status") === "active") {
    throw new HttpError(400, "That person is already an admin.");
  }

  const result = await createInvite(admin, email, role, baseUrl);
  await writeAudit(admin, {
    action: "admin.invite", targetType: "admin_invite", targetId: email,
    summary: `Invited ${email} as ${role === "super_admin" ? "super admin" : "admin"}`,
    meta: { targetEmail: email, role },
  });
  return result;
}

async function loadInvite(idRaw: unknown) {
  if (typeof idRaw !== "string" || !INVITE_ID_RE.test(idRaw)) throw new HttpError(400, "Invalid invitation.");
  const snap = await adminDb.collection("admin_invites").doc(idRaw).get();
  if (!snap.exists) throw new HttpError(404, "That invitation no longer exists.");
  return snap;
}

export async function resendAdminInvite(admin: AdminContext, idRaw: unknown, baseUrl: string) {
  const snap = await loadInvite(idRaw);
  const email = String(snap.get("email") ?? "");
  const role = cleanRole(snap.get("role"));
  if (role === "super_admin" && admin.role !== "super_admin") {
    throw new HttpError(403, "Only a super admin can resend a super admin invitation.");
  }
  const result = await createInvite(admin, email, role, baseUrl);
  await writeAudit(admin, {
    action: "admin.invite", targetType: "admin_invite", targetId: email,
    summary: `Resent invitation to ${email}`, meta: { targetEmail: email, role },
  });
  return result;
}

export async function revokeAdminInvite(admin: AdminContext, idRaw: unknown) {
  const snap = await loadInvite(idRaw);
  const email = String(snap.get("email") ?? "");
  if (snap.get("role") === "super_admin" && admin.role !== "super_admin") {
    throw new HttpError(403, "Only a super admin can revoke a super admin invitation.");
  }
  await snap.ref.delete();
  await writeAudit(admin, {
    action: "admin.revoke", targetType: "admin_invite", targetId: email,
    summary: `Revoked the invitation for ${email}`, meta: { targetEmail: email },
  });
}

/**
 * Single use: token must exist, be unexpired, and the signed-in email must match.
 * The admin record is created and the token deleted in one transaction.
 */
export async function acceptAdminInvite(session: Session, tokenRaw: unknown) {
  if (typeof tokenRaw !== "string" || !TOKEN_RE.test(tokenRaw)) throw new HttpError(400, INVALID_INVITE);
  const inviteRef = adminDb.collection("admin_invites").doc(hashToken(tokenRaw));
  const adminRef = adminDb.collection("admins").doc(session.uid);
    const authUser = await adminAuth.getUser(session.uid);
  if (!authUser.emailVerified) {
    throw new HttpError(
      400,
      "Please confirm your email address first (check your inbox for our verification email), then open this link again.",
    );
  }

  const { role } = await adminDb.runTransaction(async (tx) => {
    const inv = await tx.get(inviteRef);
    if (!inv.exists) throw new HttpError(400, INVALID_INVITE);
    const expires = (inv.get("expiresAt") as Timestamp | undefined)?.toMillis() ?? 0;
    if (expires < Date.now()) throw new HttpError(400, INVALID_INVITE);

    const invitedEmail = String(inv.get("email") ?? "").toLowerCase();
    if (!session.email || session.email.toLowerCase() !== invitedEmail) {
      throw new HttpError(400, "This invitation was sent to a different email address. Sign in with the address it was sent to.");
    }

    const inviterId = String(inv.get("invitedBy") ?? "");
    const inviterRef = adminDb.collection("admins").doc(UID_RE.test(inviterId) ? inviterId : "none");
    const [existing, inviter] = await Promise.all([tx.get(adminRef), tx.get(inviterRef)]);

    const role: AdminRole = inv.get("role") === "super_admin" ? "super_admin" : "admin";
    // A super admin invite only counts while the person who sent it is still an active super admin.
    if (role === "super_admin" && !(inviter.get("status") === "active" && inviter.get("role") === "super_admin")) {
      throw new HttpError(400, INVALID_INVITE);
    }
    if (existing.exists && existing.get("status") === "active") {
      throw new HttpError(400, "You already have admin access.");
    }

    tx.set(adminRef, {
      email: invitedEmail,
      name: authUser.displayName || "",
      role,
      status: "active",
      invitedBy: inviterId || "unknown",
      createdAt: FieldValue.serverTimestamp(),
      lastSeenAt: FieldValue.serverTimestamp(),
    });
    tx.delete(inviteRef);
    return { role };
  });

  await writeAudit(
    { uid: session.uid, email: session.email, name: authUser.displayName || "", role, authTime: session.authTime },
    {
      action: "admin.accept", targetType: "admin", targetId: session.uid,
      summary: `${session.email} accepted an invitation as ${role === "super_admin" ? "super admin" : "admin"}`,
    },
  );
}

/** Change an admin's role and/or status. Super admin only (the route enforces it). */
export async function updateAdmin(
  actor: AdminContext, uidRaw: unknown, roleRaw: unknown, statusRaw: unknown, reasonRaw: unknown,
) {
  const id = cleanUid(uidRaw);
  const reason = cleanReason(reasonRaw);
  if (id === actor.uid) throw new HttpError(400, "You can't change your own access.");

  const role = roleRaw === undefined ? undefined : cleanRole(roleRaw);
  let status: "active" | "disabled" | undefined;
  if (statusRaw !== undefined) {
    if (statusRaw !== "active" && statusRaw !== "disabled") throw new HttpError(400, "Unknown status.");
    status = statusRaw;
  }
  if (role === undefined && status === undefined) throw new HttpError(400, "Nothing to change.");

  const ref = adminDb.collection("admins").doc(id);
  const r = await adminDb.runTransaction(async (tx) => {
    const [snap, supers] = await Promise.all([tx.get(ref), tx.get(activeSupersQuery())]);
    if (!snap.exists) throw new HttpError(404, "Admin not found.");

    const curRole: AdminRole = snap.get("role") === "super_admin" ? "super_admin" : "admin";
    const curStatus = snap.get("status") === "active" ? "active" : "disabled";
    const nextRole = role ?? curRole;
    const nextStatus = status ?? curStatus;

    const wasActiveSuper = curRole === "super_admin" && curStatus === "active";
    const willBeActiveSuper = nextRole === "super_admin" && nextStatus === "active";
    if (wasActiveSuper && !willBeActiveSuper && supers.size <= 1) {
      throw new HttpError(400, "The last super admin can't be demoted or disabled.");
    }

    tx.update(ref, { role: nextRole, status: nextStatus });
    return { email: String(snap.get("email") ?? ""), curRole, curStatus, nextRole, nextStatus };
  });

  if (r.curRole !== r.nextRole) {
    await writeAudit(actor, {
      action: "admin.role", targetType: "admin", targetId: id,
      summary: `Changed ${r.email} from ${r.curRole} to ${r.nextRole}`, reason,
      meta: { targetEmail: r.email, from: r.curRole, to: r.nextRole },
    });
  }
  if (r.curStatus !== r.nextStatus) {
    await writeAudit(actor, {
      action: "admin.status", targetType: "admin", targetId: id,
      summary: `${r.nextStatus === "disabled" ? "Disabled" : "Enabled"} admin access for ${r.email}`, reason,
      meta: { targetEmail: r.email },
    });
  }
}

export async function removeAdmin(actor: AdminContext, uidRaw: unknown, reasonRaw: unknown) {
  const id = cleanUid(uidRaw);
  const reason = cleanReason(reasonRaw);
  if (id === actor.uid) throw new HttpError(400, "You can't remove yourself.");

  const ref = adminDb.collection("admins").doc(id);
  const email = await adminDb.runTransaction(async (tx) => {
    const [snap, supers] = await Promise.all([tx.get(ref), tx.get(activeSupersQuery())]);
    if (!snap.exists) throw new HttpError(404, "Admin not found.");
    const isActiveSuper = snap.get("role") === "super_admin" && snap.get("status") === "active";
    if (isActiveSuper && supers.size <= 1) throw new HttpError(400, "The last super admin can't be removed.");
    tx.delete(ref);
    return String(snap.get("email") ?? "");
  });

  await writeAudit(actor, {
    action: "admin.remove", targetType: "admin", targetId: id,
    summary: `Removed admin access for ${email}`, reason, meta: { targetEmail: email },
  });
}


/* ---------- form moderation ---------- */

const FORM_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

async function loadForm(idRaw: unknown) {
  if (typeof idRaw !== "string" || !FORM_ID_RE.test(idRaw)) throw new HttpError(400, "Invalid form.");
  const snap = await adminDb.collection("forms").doc(idRaw).get();
  if (!snap.exists) throw new HttpError(404, "Form not found.");
  return snap;
}

/** Moderation: the form goes back to draft. No ownership check, because this is an admin action. */
export async function unpublishFormAsAdmin(admin: AdminContext, idRaw: unknown, reasonRaw: unknown) {
  const reason = cleanReason(reasonRaw);
  const snap = await loadForm(idRaw);
  if (snap.get("status") !== "published") throw new HttpError(400, "This form is already a draft.");

  await snap.ref.update({ status: "draft", updatedAt: FieldValue.serverTimestamp() });
  const title = String(snap.get("title") ?? "Untitled");
  await writeAudit(admin, {
    action: "form.unpublish", targetType: "form", targetId: snap.id,
    summary: `Unpublished the form "${title}"`, reason,
    meta: { ownerId: String(snap.get("ownerId") ?? "") },
  });
}

/** Permanent. Deletes the form and everything under it (including responses). Super admin only (route enforces it). */
export async function deleteFormAsAdmin(admin: AdminContext, idRaw: unknown, reasonRaw: unknown) {
  const reason = cleanReason(reasonRaw);
  const snap = await loadForm(idRaw);
  const title = String(snap.get("title") ?? "Untitled");
  const ownerId = String(snap.get("ownerId") ?? "");
  const responses = Number(snap.get("responseCount") ?? 0);

  await adminDb.recursiveDelete(snap.ref);
  await writeAudit(admin, {
    action: "form.delete", targetType: "form", targetId: snap.id,
    summary: `Deleted the form "${title}" (${responses} responses)`, reason,
    meta: { ownerId },
  });
}


/* ---------- platform settings ---------- */

function parseSettings(raw: unknown): PlatformSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  const a = r?.announcement && typeof r.announcement === "object" ? (r.announcement as Record<string, unknown>) : null;
  if (!r || !a) throw new HttpError(400, "Invalid settings.");
  if (typeof r.signupsOpen !== "boolean" || typeof r.publicSubmissionsOpen !== "boolean" || typeof a.active !== "boolean") {
    throw new HttpError(400, "Invalid settings.");
  }
  const limit = Number(r.aiDailyLimit);
  if (!Number.isInteger(limit) || limit < 0 || limit > 1000) {
    throw new HttpError(400, "AI messages per day must be a whole number from 0 to 1000.");
  }
  const text = typeof a.text === "string" ? a.text.trim() : "";
  if (text.length > 280) throw new HttpError(400, "The announcement is too long (280 characters at most).");
  if (a.active && !text) throw new HttpError(400, "Write the announcement text, or turn the banner off.");
  return {
    signupsOpen: r.signupsOpen,
    publicSubmissionsOpen: r.publicSubmissionsOpen,
    aiDailyLimit: limit,
    announcement: { active: a.active, text },
  };
}

export async function updatePlatformSettings(admin: AdminContext, raw: unknown, reasonRaw: unknown) {
  const reason = cleanReason(reasonRaw);
  const next = parseSettings(raw);
  const before = await getPlatformSettings();

  const changed = (Object.keys(next) as (keyof PlatformSettings)[]).filter(
    (k) => JSON.stringify(next[k]) !== JSON.stringify(before[k]),
  );
  if (changed.length === 0) throw new HttpError(400, "Nothing was changed.");

  await adminDb
    .collection("platform_settings")
    .doc("global")
    .set({ ...next, updatedAt: FieldValue.serverTimestamp(), updatedBy: admin.uid });

  await writeAudit(admin, {
    action: "settings.update",
    targetType: "settings",
    targetId: "global",
    summary: `Changed platform settings: ${changed.join(", ")}`,
    reason,
    meta: Object.fromEntries(changed.map((k) => [k, JSON.stringify(next[k])])),
  });
}