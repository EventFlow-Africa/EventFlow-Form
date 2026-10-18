/*
  The one place to connect real authentication.
  Place at: lib/auth-client.ts

  The signup, login, forgot-password forms and the workspace sidebar call these
  functions. Replace the bodies with your provider (Supabase, Clerk,
  NextAuth/Auth.js, your own API...). Each function should resolve on success and
  throw an Error with a readable message on failure; the UI shows that message.
*/

export type Provider = "google";

const NOT_CONNECTED = "Sign-in isn't connected yet. Add your auth provider in lib/auth-client.ts.";

export async function signUpWithEmail(_input: { name: string; email: string; password: string }): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

export async function signInWithEmail(_input: { email: string; password: string }): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

export async function signInWithProvider(_provider: Provider): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/** Should send a recovery email. Resolve even if no account exists for that address. */
export async function requestPasswordReset(_email: string): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

export async function signOut(): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/** Save the display name. Validate on the server too (1–80 characters). */
export async function updateProfile(_input: { name: string }): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/**
 * Change the password. Must verify the current password on the server and reject
 * the change with a readable message ("Your current password isn't right.") if it
 * doesn't match. Consider signing out other sessions afterwards.
 */
export async function changePassword(_input: { currentPassword: string; newPassword: string }): Promise<void> {
  throw new Error(NOT_CONNECTED);
}