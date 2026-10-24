"use client";

import AdminAcceptView from "@/components/admin/AdminAcceptView";
import { acceptInvite } from "@/lib/admin-client";

export default function AcceptClient({ token }: { token: string }) {
  return <AdminAcceptView hasToken={token.length > 0} onAccept={() => acceptInvite(token)} />;
}