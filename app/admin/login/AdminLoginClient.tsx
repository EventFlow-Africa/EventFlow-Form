"use client";

import AdminLoginForm from "@/components/admin/AdminLoginForm";

export default function AdminLoginClient({ reauth, next }: { reauth: boolean; next: string }) {
  // SWAP LATER: use signInWithEmail / signInWithProvider("google") from lib/auth-client.ts,
  // then ask the server if this account is an admin. If not: signOut() and throw (the form
  // shows the one generic message). If yes: window.location.href = next.
  const notWired = async () => {
    void next;
    throw new Error("Sign-in is not connected yet.");
  };
  return <AdminLoginForm reauth={reauth} onEmailSignIn={notWired} onGoogleSignIn={notWired} />;
}