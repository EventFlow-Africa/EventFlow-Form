import type { Metadata } from "next";
import { Suspense } from "react";
import PlansView from "@/components/admin/PlansView";
import { requireAdmin } from "@/lib/admin";
import { getPlansData } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · Plans", robots: { index: false, follow: false } };

async function Content() {
  await requireAdmin();
  return <PlansView data={await getPlansData()} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}