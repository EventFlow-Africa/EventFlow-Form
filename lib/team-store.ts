import { randomBytes } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { getPlan } from "./plans";
import { getUserProfile } from "./user-profile";
import { resolveWorkspace } from "./workspace";
import type { Invitation, Member, TeamRole } from "./workspace-data";

const users = adminDb.collection("users");
const invitations = adminDb.collection("invitations");

const ASSIGNABLE: TeamRole[] = ["viewer", "editor", "admin"];
const WEEK = 7 * 86_400_000;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

/**
 * When "true", accepting an invitation also needs a verified email on the Firebase account.
 * Leave it off until the app can send people a verification email (see JoinWorkspace), or
 * password sign-ups would be locked out of invitations.
 */
const REQUIRE_VERIFIED_EMAIL = process.env.REQUIRE_VERIFIED_INVITE_EMAIL === "true";

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const asRole = (v: unknown): TeamRole => (v === "admin" || v === "editor" || v === "viewer" ? v : "viewer");
const labelOf = (name: unknown, email: unknown) =>
  String(name || "").trim() || String(email || "").split("@")[0] || "Member";

async function seatsFor(workspaceId: string) {
  const profile = await getUserProfile(workspaceId);
  return (getPlan(profile?.plan ?? "free") ?? getPlan("free")!).limits.seats;
}

/* ---------- reading ---------- */

export async function listMembers(workspaceId: string, currentUserId: string): Promise<Member[]> {
  const ownerSnap = await users.doc(workspaceId).get();
  const owner: Member = {
    id: workspaceId,
    name: labelOf(ownerSnap.get("name"), ownerSnap.get("email")),
    email: String(ownerSnap.get("email") ?? ""),
    role: "owner",
    isYou: workspaceId === currentUserId,
  };

  const q = await users.where("workspaceId", "==", workspaceId).limit(100).get();
  const others: Member[] = q.docs
    .filter((d) => d.id !== workspaceId)
    .map((d) => ({
      id: d.id,
      name: labelOf(d.get("name"), d.get("email")),
      email: String(d.get("email") ?? ""),
      role: asRole(d.get("role")),
      isYou: d.id === currentUserId,
    }));
  return [owner, ...others];
}

/** Pending invitations that haven't expired. */
export async function listInvitations(workspaceId: string): Promise<Invitation[]> {
  const q = await invitations.where("workspaceId", "==", workspaceId).limit(100).get();
  const now = Date.now();
  return q.docs
    .filter((d) => (d.get("expiresAt") as Timestamp).toMillis() > now)
    .map((d) => ({
      id: d.id,
      email: String(d.get("email")),
      role: asRole(d.get("role")),
      expiresAt: (d.get("expiresAt") as Timestamp).toDate().toISOString(),
      link: `${appUrl()}/dashboard/team?invite=${d.id}`,
    }))
    .sort((a, b) => b.expiresAt.localeCompare(a.expiresAt));
}

/* ---------- invitations ---------- */

export async function createInvitationFor(
  workspaceId: string,
  actorId: string,
  rawEmail: string,
  rawRole: string,
): Promise<Invitation> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200) throw new HttpError(400, "Enter a valid email address.");
  if (!ASSIGNABLE.includes(rawRole as TeamRole)) throw new HttpError(400, "Choose a role.");

  const seats = await seatsFor(workspaceId);
  if (seats <= 1) throw new HttpError(403, "Team access is included with Creator and higher plans.");

  const [members, pending] = await Promise.all([listMembers(workspaceId, actorId), listInvitations(workspaceId)]);
  if (members.some((m) => m.email.toLowerCase() === email) || pending.some((i) => i.email.toLowerCase() === email)) {
    throw new HttpError(409, "That person is already on your team or has a pending invitation.");
  }
  if (members.length + pending.length >= seats) {
    throw new HttpError(403, `All ${seats} seats are in use. Remove someone or upgrade your plan to add more.`);
  }

  const token = randomBytes(24).toString("base64url");
  const expires = Date.now() + WEEK;
  await invitations.doc(token).create({
    workspaceId,
    email,
    role: rawRole,
    invitedBy: actorId,
    expiresAt: Timestamp.fromMillis(expires),
    createdAt: FieldValue.serverTimestamp(),
  });

  return {
    id: token,
    email,
    role: rawRole as TeamRole,
    expiresAt: new Date(expires).toISOString(),
    link: `${appUrl()}/dashboard/team?invite=${token}`,
  };
}

export async function revokeInvitationFor(workspaceId: string, id: string) {
  if (!TOKEN_RE.test(id)) throw new HttpError(404, "That invitation wasn't found.");
  const snap = await invitations.doc(id).get();
  if (!snap.exists || snap.get("workspaceId") !== workspaceId) throw new HttpError(404, "That invitation wasn't found.");
  await snap.ref.delete();
}

/** The invited person accepts with the secret token. */
export async function acceptInvitationFor(userId: string, email: string, token: string) {
  if (!TOKEN_RE.test(token)) throw new HttpError(400, "That doesn't look like a valid invitation.");

  // Optional hardening: the email must be verified, and we compare the email stored on the
  // Firebase account itself (not the one passed in) against the invitation.
  if (REQUIRE_VERIFIED_EMAIL) {
    const account = await getAuth().getUser(userId);
    if (!account.email || !account.emailVerified) {
      throw new HttpError(403, "Please verify your email address first, then open the invitation link again.");
    }
    email = account.email;
  }

  const ref = invitations.doc(token);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(404, "This invitation isn't valid or has already been used.");
  if ((snap.get("expiresAt") as Timestamp).toMillis() < Date.now()) {
    throw new HttpError(410, "This invitation has expired. Ask for a new one.");
  }
  if (String(snap.get("email")).toLowerCase() !== email.toLowerCase()) {
    throw new HttpError(403, "This invitation was sent to a different email address.");
  }

  const workspaceId = String(snap.get("workspaceId"));
  if (workspaceId === userId) throw new HttpError(400, "You can't join your own workspace.");

  const current = await resolveWorkspace(userId);
  if (current.workspaceId !== userId) throw new HttpError(409, "You're already part of another workspace. Leave it first.");

  const [seats, members] = await Promise.all([seatsFor(workspaceId), listMembers(workspaceId, userId)]);
  if (members.length >= seats) throw new HttpError(403, "This workspace has no free seats left.");

  await users.doc(userId).set({ workspaceId, role: asRole(snap.get("role")) }, { merge: true });
  await ref.delete();

  const owner = members[0];
  return { workspaceName: owner?.name ? `${owner.name}'s workspace` : "the workspace" };
}

/* ---------- members ---------- */

async function assertMember(workspaceId: string, actorId: string, targetId: string) {
  if (targetId === workspaceId) throw new HttpError(400, "The owner can't be changed or removed.");
  if (targetId === actorId) throw new HttpError(400, "You can't change your own access here.");
  const snap = await users.doc(targetId).get();
  if (!snap.exists || snap.get("workspaceId") !== workspaceId) throw new HttpError(404, "That person isn't on this team.");
  return snap;
}

export async function setMemberRoleFor(workspaceId: string, actorId: string, targetId: string, rawRole: string) {
  if (!ASSIGNABLE.includes(rawRole as TeamRole)) throw new HttpError(400, "Choose a role.");
  const snap = await assertMember(workspaceId, actorId, targetId);
  await snap.ref.update({ role: rawRole });
}

export async function removeMemberFor(workspaceId: string, actorId: string, targetId: string) {
  const snap = await assertMember(workspaceId, actorId, targetId);
  await snap.ref.update({ workspaceId: FieldValue.delete(), role: FieldValue.delete() });
}

/** A member leaves, and goes back to working in their own workspace. */
export async function leaveWorkspaceFor(userId: string) {
  const { workspaceId, role } = await resolveWorkspace(userId);
  if (role === "owner" || workspaceId === userId) throw new HttpError(400, "You own this workspace, so you can't leave it.");
  await users.doc(userId).update({ workspaceId: FieldValue.delete(), role: FieldValue.delete() });
}