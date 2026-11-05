import { cache } from "react";
import { connection } from "next/server";
import type { Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "./firebase-admin";

export type UserProfile = {
  name: string;
  email: string;
  /** The plan in force right now. A paid plan whose paid period has ended counts as "free". */
  plan: string;
  onboarded: boolean;
  useCase?: string;
  photoVersion?: number;
};

export const getUserProfile = cache(async (uid: string): Promise<UserProfile | null> => {
  await connection();
  const snap = await adminDb.collection("users").doc(uid).get();
  if (!snap.exists) return null;
  const d = snap.data() ?? {};

  // Plans bought through checkout have an end date. Once it passes the person is on Free,
  // even before the daily clean-up runs. Plans set by hand (no end date) never expire.
  const ends = d.planExpiresAt as Timestamp | undefined;
  const ended = !!ends && typeof ends.toMillis === "function" && ends.toMillis() < Date.now();

  return {
    name: String(d.name ?? ""),
    email: String(d.email ?? ""),
    plan: ended ? "free" : String(d.plan ?? "free"),
    onboarded: d.onboarded === true,
    useCase: typeof d.useCase === "string" ? d.useCase : undefined,
    photoVersion: typeof d.photoVersion === "number" ? d.photoVersion : undefined,
  };
});

/** true if the account has an email and password (false for Google-only accounts) */
export const hasPasswordSignIn = cache(async (uid: string): Promise<boolean> => {
  await connection();
  try {
    const user = await adminAuth.getUser(uid);
    return user.providerData.some((p) => p.providerId === "password");
  } catch {
    return true;
  }
});