import type { Metadata } from "next";
import { Suspense } from "react";
import SystemView from "@/components/admin/SystemView";
import { mockSystem } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · System", robots: { index: false, follow: false } };

async function Content() {
  // SWAP LATER: const data = await getSystemData();  (email_queue, email_log, ai_usage, platform_status/cron)
  return <SystemView data={mockSystem} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}