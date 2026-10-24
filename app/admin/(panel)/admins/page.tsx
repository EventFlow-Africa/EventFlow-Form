import type { Metadata } from "next";
import { Suspense } from "react";
import AdminsClient from "./AdminsClient";
import { requireAdmin } from "@/lib/admin";
import { getAdminsData } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · Admins", robots: { index: false, follow: false } };

async function Content() {
  const admin = await requireAdmin();
  return <AdminsClient data={await getAdminsData(admin)} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}