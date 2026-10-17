/**
 * Single place to connect your auth provider (Firebase, Supabase, etc.).
 * These stubs only wait briefly so the UI can be tested. They do NOT
 * create real accounts or sessions yet.
 */

export type AuthResult = { ok: true } | { ok: false; message: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  void email;
  void password;
  await wait(700);
  // TODO: replace with the real sign-in call and map provider errors to friendly messages.
  return { ok: true };
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<AuthResult> {
  void name;
  void email;
  void password;
  await wait(900);
  // TODO: replace with the real sign-up call.
  return { ok: true };
}

/**
 * Sends a password reset email.
 * Stub only: replace with your provider's reset call. Whatever you use,
 * return ok even when the email has no account, so the form never reveals
 * which emails are registered.
 */
export async function sendPasswordReset(email: string): Promise<AuthResult> {
  void email;
  await wait(800);
  // TODO: replace with the real password reset call.
  return { ok: true };
}