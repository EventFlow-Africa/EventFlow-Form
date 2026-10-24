import type { Metadata } from "next";
import { Suspense } from "react";
import SystemView from "@/components/admin/SystemView";
import { requireAdmin } from "@/lib/admin";
import { getSystemData } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · System", robots: { index: false, follow: false } };

async function Content() {
  await requireAdmin();
  return <SystemView data={await getSystemData()} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}