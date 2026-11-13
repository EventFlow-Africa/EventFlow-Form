/*
  Asks the server whether an email address could be real. If anything goes wrong it says "fine",
  so a hiccup on our side never stops someone creating an account.
  Place at: lib/email-check-client.ts
*/

export async function emailProblem(email: string): Promise<string | null> {
  try {
    const res = await fetch("/api/auth/check-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; message?: string; error?: string } | null;
    if (res.status === 429) return data?.error ?? "Too many attempts. Please wait a few minutes and try again.";
    if (data && data.ok === false && data.message) return data.message;
    return null;
  } catch {
    return null;
  }
}