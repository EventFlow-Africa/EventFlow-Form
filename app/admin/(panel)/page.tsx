import type { Metadata } from "next";
import { Suspense } from "react";
import OverviewView from "@/components/admin/OverviewView";
import { requireAdmin } from "@/lib/admin";
import { getOverview } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · Overview", robots: { index: false, follow: false } };

async function Content() {
  await requireAdmin();
  return <OverviewView data={await getOverview()} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}