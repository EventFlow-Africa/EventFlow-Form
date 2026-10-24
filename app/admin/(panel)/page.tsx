import type { Metadata } from "next";
import { Suspense } from "react";
import OverviewView from "@/components/admin/OverviewView";
import { mockOverview } from "@/components/admin/mock";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "Admin · Overview", robots: { index: false, follow: false } };

  async function Content() {
  await requireAdmin();
  // SWAP LATER: const data = await getOverview();  (lib/admin-data.ts)
  return <OverviewView data={mockOverview} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}