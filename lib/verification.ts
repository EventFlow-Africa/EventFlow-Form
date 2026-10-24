/*
  Is this person's email confirmed? Place at: lib/verification.ts
  Google accounts are confirmed already. Email-and-password accounts must click our link.
  Firebase is the source of truth; we keep a copy on the user's document so we don't ask it every time.
  People whose account was created BEFORE the date in EMAIL_VERIFICATION_ENFORCED_FROM are exempt,
  so switching this on doesn't lock out existing users. Leave it empty to require it from everyone.
*/

import { cache } from "react";
import { connection } from "next/server";
import type { DocumentSnapshot } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "./firebase-admin";

function exempt(snap: DocumentSnapshot) {
  const from = process.env.EMAIL_VERIFICATION_ENFORCED_FROM;
  if (!from) return false;
  const created = snap.get("createdAt") as { toMillis?: () => number } | undefined;
  const cutoff = Date.parse(from);
  return !!created?.toMillis && Number.isFinite(cutoff) && created.toMillis() < cutoff;
}

export const isEmailVerified = cache(async (uid: string): Promise<boolean> => {
  await connection();
  const ref = adminDb.collection("users").doc(uid);
  const snap = await ref.get();
  if (snap.get("emailVerified") === true || exempt(snap)) return true;

  const user = await adminAuth.getUser(uid);
  if (user.emailVerified) {
    await ref.set({ emailVerified: true }, { merge: true });
    return true;
  }
  return false;
});