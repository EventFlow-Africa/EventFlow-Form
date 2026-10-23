import type { Metadata } from "next";
import { Suspense } from "react";
import SettingsClient from "./SettingsClient";
import { mockSettings } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · Settings", robots: { index: false, follow: false } };

async function Content() {
  // SWAP LATER: const data = await getSettingsData(admin)  (platform_settings/global + my last 5 admin_audit rows)
  return <SettingsClient data={mockSettings} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}