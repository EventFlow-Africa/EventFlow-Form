import type { Metadata } from "next";
import { Suspense } from "react";
import AdminsClient from "./AdminsClient";
import { mockAdmins } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · Admins", robots: { index: false, follow: false } };

async function Content() {
  // SWAP LATER: const data = await getAdminsData(admin)  (admins + admin_invites, pending only)
  return <AdminsClient data={mockAdmins} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}