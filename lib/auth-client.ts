import { FirebaseError } from "firebase/app";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword,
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
    case "auth/missing-email":
      return new Error("This account has no email address to verify.");
    case "auth/user-disabled":
      return new Error("This account has been disabled.");
    default:
      return new Error("Something went wrong. Please try again.");
  }
}

/* ---------- session ---------- */

/** Hands the Firebase sign-in to our server, which sets the secure cookie. */
async function startSession(user: User, name?: string, noCreate = false) {
  const idToken = await user.getIdToken(true);
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, name, noCreate }),
  });
  if (!res.ok) {
    await firebaseSignOut(auth).catch(() => {});
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Couldn't start your session. Please try again.");
  }
}

/* ---------- sign up / in / out ---------- */

export async function signUpWithEmail(input: { name: string; email: string; password: string }): Promise<{ needsVerification: boolean }> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, input.email, input.password);
    await setFirebaseDisplayName(cred.user, { displayName: input.name });
    await startSession(cred.user, input.name);
    // Our own branded email (sent through Resend by the server). A failure never blocks sign-up:
    // the "check your inbox" page has a Resend button.
    const needsVerification = !cred.user.emailVerified;
    if (needsVerification) await sendVerificationEmail().catch(() => {});
    return { needsVerification };
  } catch (err) {
    throw friendly(err);
  }
}

export async function signInWithEmail(
  input: { email: string; password: string },
  opts?: { noCreate?: boolean },
): Promise<void> {
  try {
    const cred = await signInWithEmailAndPassword(auth, input.email, input.password);
    await startSession(cred.user, undefined, opts?.noCreate);
  } catch (err) {
    throw friendly(err);
  }
}

export async function signInWithProvider(_provider: Provider, opts?: { noCreate?: boolean }): Promise<void> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
        const cred = await signInWithPopup(auth, provider);
    await startSession(cred.user, undefined, opts?.noCreate);
  } catch (err) {
    throw friendly(err);
  }
}

export async function signOut(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
  await firebaseSignOut(auth).catch(() => {});
}

/**
 * Asks our server to email a reset link (a branded email through Resend). The answer is always the same
 * whether or not the address has an account, so it can't be used to find out who has one.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const res = await fetch("/api/auth/password-reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Couldn't send the email. Please try again.");
  }
}

/* ---------- email verification ---------- */

/** Asks the server whether this email is confirmed (the server checks Firebase, so it is the truth). */
export async function isEmailVerified(): Promise<boolean> {
  const res = await fetch("/api/auth/verification/status", { cache: "no-store" });
  const data = (await res.json().catch(() => null)) as { verified?: boolean } | null;
  return !!res.ok && !!data?.verified;
}

/** Sends (or re-sends) our confirmation email to the signed-in person. Throws a message that is safe to show. */
export async function sendVerificationEmail(): Promise<void> {
  const res = await fetch("/api/auth/verification/send", { method: "POST" });
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) throw new Error(data?.error ?? "Couldn't send the email. Please try again.");
}

/* ---------- not connected yet (Settings page, later) ---------- */


/* ---------- account settings ---------- */

export async function updateProfile(input: { name: string }): Promise<void> {
  const res = await fetch("/api/account", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: input.name }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Couldn't save your profile. Please try again.");
  }
}

/**
 * Firebase checks the current password itself. Changing a password signs out every other device,
 * so we start a fresh session here to keep this one signed in.
 */
export async function changePassword(input: { currentPassword: string; newPassword: string }): Promise<void> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("Please sign out and sign in again, then try changing your password.");
  }

  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, input.currentPassword));
  } catch (err) {
    if (err instanceof FirebaseError && (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password")) {
      throw new Error("Your current password isn't right.");
    }
    throw friendly(err);
  }

  try {
    await updatePassword(user, input.newPassword);
    await startSession(user);
    // A safety notice by email. Never blocks or fails the password change.
    void fetch("/api/account/password-changed", { method: "POST" }).catch(() => {});
  } catch (err) {
    throw friendly(err);
  }
}

/** Takes the small square JPEG made by squareJpegDataUrl(). Returns where the photo is shown from. */
export async function uploadProfilePhoto(dataUrl: string): Promise<{ url: string }> {
  const res = await fetch("/api/account/photo", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ photo: dataUrl }),
  });
  const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !data?.url) throw new Error(data?.error ?? "Couldn't save your photo. Please try again.");
  return { url: data.url };
}

/** Returns the photo to fall back to (their Google photo), or null. */
export async function removeProfilePhoto(): Promise<{ url: string | null }> {
  const res = await fetch("/api/account/photo", { method: "DELETE" });
  const data = (await res.json().catch(() => null)) as { url?: string | null; error?: string } | null;
  if (!res.ok) throw new Error(data?.error ?? "Couldn't remove your photo. Please try again.");
  return { url: data?.url ?? null };
}