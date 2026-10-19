import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile as setFirebaseDisplayName,
  type User,
} from "firebase/auth";
import { auth } from "./firebase";

export type Provider = "google";

/* ---------- friendly errors ---------- */

function friendly(err: unknown): Error {
  if (!(err instanceof FirebaseError)) return err instanceof Error ? err : new Error("Something went wrong. Please try again.");

  switch (err.code) {
    case "auth/email-already-in-use":
      return new Error("An account with this email already exists. Try signing in instead.");
    case "auth/invalid-email":
      return new Error("Enter a valid email address.");
    case "auth/weak-password":
      return new Error("Choose a stronger password (at least 8 characters).");
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return new Error("That email and password don't match.");
    case "auth/too-many-requests":
      return new Error("Too many attempts. Wait a few minutes and try again.");
    case "auth/network-request-failed":
      return new Error("Check your internet connection and try again.");
    case "auth/popup-blocked":
      return new Error("Your browser blocked the sign-in window. Allow pop-ups for this site and try again.");
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return new Error(""); // the person closed the window: show no error
    case "auth/account-exists-with-different-credential":
      return new Error("This email is already registered with a different sign-in method.");
    case "auth/operation-not-allowed":
      return new Error("This sign-in method isn't turned on yet. Enable it in the Firebase console.");
    case "auth/user-disabled":
      return new Error("This account has been disabled.");
    default:
      return new Error("Something went wrong. Please try again.");
  }
}

/* ---------- session ---------- */

/** Hands the Firebase sign-in to our server, which sets the secure cookie. */
async function startSession(user: User, name?: string) {
  const idToken = await user.getIdToken(true);
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, name }),
  });
  if (!res.ok) {
    await firebaseSignOut(auth).catch(() => {});
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Couldn't start your session. Please try again.");
  }
}

/* ---------- sign up / in / out ---------- */

export async function signUpWithEmail(input: { name: string; email: string; password: string }): Promise<void> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, input.email, input.password);
    await setFirebaseDisplayName(cred.user, { displayName: input.name });
    await startSession(cred.user, input.name);
  } catch (err) {
    throw friendly(err);
  }
}

export async function signInWithEmail(input: { email: string; password: string }): Promise<void> {
  try {
    const cred = await signInWithEmailAndPassword(auth, input.email, input.password);
    await startSession(cred.user);
  } catch (err) {
    throw friendly(err);
  }
}

export async function signInWithProvider(_provider: Provider): Promise<void> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const cred = await signInWithPopup(auth, provider);
    await startSession(cred.user);
  } catch (err) {
    throw friendly(err);
  }
}

export async function signOut(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
  await firebaseSignOut(auth).catch(() => {});
}

/** Sends a recovery email. Resolves even if there's no such account, so it can't be used to find out who has one. */
export async function requestPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    if (err instanceof FirebaseError && err.code === "auth/user-not-found") return;
    throw friendly(err);
  }
}

/* ---------- not connected yet (Settings page, later) ---------- */

const NOT_CONNECTED = "This isn't connected yet.";

export async function updateProfile(_input: { name: string }): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

export async function changePassword(_input: { currentPassword: string; newPassword: string }): Promise<void> {
  throw new Error(NOT_CONNECTED);
}