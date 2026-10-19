import { cache } from "react";
import { connection } from "next/server";
import { adminDb } from "./firebase-admin";

export type UserProfile = {
  name: string;
  email: string;
  plan: string;
  onboarded: boolean;
  useCase?: string;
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
  };
});