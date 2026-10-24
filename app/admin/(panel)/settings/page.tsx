import type { Metadata } from "next";
import { Suspense } from "react";
import SettingsClient from "./SettingsClient";
import { requireAdmin } from "@/lib/admin";
import { getSettingsData } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · Settings", robots: { index: false, follow: false } };

async function Content() {
  const admin = await requireAdmin();
  return <SettingsClient data={await getSettingsData(admin)} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content />
    </Suspense>
  );
}