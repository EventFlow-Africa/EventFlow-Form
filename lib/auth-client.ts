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