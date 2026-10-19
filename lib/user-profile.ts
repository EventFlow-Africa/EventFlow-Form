import { cache } from "react";
import { connection } from "next/server";
import { adminAuth, adminDb } from "./firebase-admin";

export type UserProfile = {
  name: string;
  email: string;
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
  return {
    name: String(d.name ?? ""),
    email: String(d.email ?? ""),
    plan: String(d.plan ?? "free"),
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