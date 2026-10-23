"use client";

import AdminAcceptView from "@/components/admin/AdminAcceptView";

export default function AcceptClient({ token }: { token: string }) {
  // SWAP LATER: POST /api/admin/admins/accept { token } via lib/admin-client.ts
  const accept = async () => { await new Promise((r) => setTimeout(r, 500)); };
  return <AdminAcceptView hasToken={token.length > 0} onAccept={accept} />;
}