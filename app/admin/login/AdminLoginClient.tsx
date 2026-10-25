"use client";

import AdminLoginForm from "@/components/admin/AdminLoginForm";
import { signInAdminEmail, signInAdminGoogle, signOutAdmin } from "@/lib/admin-auth-client";

export default function AdminLoginClient({ reauth, next }: { reauth: boolean; next: string }) {
  async function finish() {
    // Someone accepting an invitation isn't an admin yet. The accept route checks token and email itself.
    if (next.startsWith("/admin/accept")) {
      window.location.href = next;
      return;
    }
    const res = await fetch("/api/admin/me", { cache: "no-store" });
    if (!res.ok) {
      await signOutAdmin();
      throw new Error("not admin");
    }
    window.location.href = next;
  }

  return (
    <AdminLoginForm
      reauth={reauth}
      onEmailSignIn={async (email, password) => { await signInAdminEmail(email, password); await finish(); }}
      onGoogleSignIn={async () => { await signInAdminGoogle(); await finish(); }}
    />
  );
}