import type { Metadata } from "next";
import { Suspense } from "react";
import PlansView from "@/components/admin/PlansView";
import { mockPlans } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · Plans", robots: { index: false, follow: false } };

async function Content() {
  // SWAP LATER: const data = await getPlansData();  (counts + admin_audit rows for plan changes)
  return <PlansView data={mockPlans} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}