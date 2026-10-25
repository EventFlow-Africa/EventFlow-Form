import { getApp, getApps, initializeApp } from "firebase/app";
import {
  EmailAuthProvider, GoogleAuthProvider, getAuth, reauthenticateWithCredential,
  signInWithEmailAndPassword, signInWithPopup, signOut as fbSignOut, updatePassword, type User,
} from "firebase/auth";
import "./firebase"; // makes sure the default app exists first

// A second Firebase app: its sign-in is stored separately from the customer app's.
const adminApp = getApps().find((a) => a.name === "admin") ?? initializeApp(getApp().options, "admin");
const adminAuthClient = getAuth(adminApp);

async function startSession(user: User) {
  const idToken = await user.getIdToken(true);
  const res = await fetch("/api/admin/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) {
    await fbSignOut(adminAuthClient).catch(() => {});
    throw new Error("Couldn't start your session.");
  }
}

export async function signInAdminEmail(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(adminAuthClient, email, password);
  await startSession(cred.user);
}

export async function signInAdminGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const cred = await signInWithPopup(adminAuthClient, provider);
    await startSession(cred.user);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") throw new Error("");
    throw e;
  }
}

export async function signOutAdmin() {
  await fetch("/api/admin/session", { method: "DELETE" }).catch(() => {});
  await fbSignOut(adminAuthClient).catch(() => {});
}

export async function changeAdminPassword(currentPassword: string, newPassword: string) {
  await adminAuthClient.authStateReady();
  const user = adminAuthClient.currentUser;
  if (!user?.email) throw new Error("Please sign in again, then try once more.");
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
  } catch {
    throw new Error("Your current password isn't right.");
  }
  await updatePassword(user, newPassword);
  await startSession(user);
}