"use client";

import { useRouter } from "next/navigation";
import AdminsView from "@/components/admin/AdminsView";
import type { AdminsData } from "@/components/admin/types";
import {
  inviteAdmin, removeAdmin, resendInvite, revokeInvite, setAdminRole, setAdminStatus,
} from "@/lib/admin-client";

export default function AdminsClient({ data }: { data: AdminsData }) {
  const router = useRouter();
  return (
    <AdminsView
      data={data}
      actions={{
        invite: async (email, role) => { const r = await inviteAdmin(email, role); router.refresh(); return r; },
        resend: async (id) => { const r = await resendInvite(id); router.refresh(); return r; },
        revoke: async (id) => { await revokeInvite(id); router.refresh(); },
        setRole: async (uid, role, reason) => { await setAdminRole(uid, role, reason); router.refresh(); },
        setStatus: async (uid, status, reason) => { await setAdminStatus(uid, status, reason); router.refresh(); },
        remove: async (uid, reason) => { await removeAdmin(uid, reason); router.refresh(); },
      }}
    />
  );
}