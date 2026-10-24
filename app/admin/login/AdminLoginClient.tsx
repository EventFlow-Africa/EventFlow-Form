"use client";

import AdminLoginForm from "@/components/admin/AdminLoginForm";
import { signInWithEmail, signInWithProvider, signOut } from "@/lib/auth-client";

export default function AdminLoginClient({ reauth, next }: { reauth: boolean; next: string }) {
  /** After signing in, ask the server whether this account is an admin. If not, undo the sign-in. */
  async function finish() {
    const res = await fetch("/api/admin/me", { cache: "no-store" });
    if (!res.ok) {
      await signOut();
      throw new Error("not admin");
    }
    // Full page load so the server layout sees the fresh cookie.
    window.location.href = next;
  }

  return (
    <AdminLoginForm
      reauth={reauth}
      onEmailSignIn={async (email, password) => {
        await signInWithEmail({ email, password });
        await finish();
      }}
      onGoogleSignIn={async () => {
        await signInWithProvider("google");
        await finish();
      }}
    />
  );
}