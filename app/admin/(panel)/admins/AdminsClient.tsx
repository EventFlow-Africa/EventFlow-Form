"use client";

import AdminsView from "@/components/admin/AdminsView";
import type { AdminsData } from "@/components/admin/types";

const wait = () => new Promise((r) => setTimeout(r, 500));
const stub = async () => {
  // SWAP LATER: call the /api/admin/admins/... routes via lib/admin-client.ts, then router.refresh().
  await wait();
};

export default function AdminsClient({ data }: { data: AdminsData }) {
  return (
    <AdminsView
      data={data}
      actions={{
        invite: async () => { await wait(); return { link: "http://localhost:3000/admin/accept?token=SAMPLE_TOKEN" }; },
        resend: stub, revoke: stub, setRole: stub, setStatus: stub, remove: stub,
      }}
    />
  );
}