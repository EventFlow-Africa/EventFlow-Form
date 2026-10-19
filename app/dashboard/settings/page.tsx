import { Suspense } from "react";
import type { Metadata } from "next";
import AccountSettings from "@/components/workspace/AccountSettings";
import { getAccount } from "@/lib/workspace-data";

export const metadata: Metadata = { title: "Settings | EventFlow Forms" };

async function SettingsContent() {
  const account = await getAccount();

  return (
    <div className="max-w-5xl">
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        Account settings
      </h1>
      <AccountSettings account={account} />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsContent />
    </Suspense>
  );
}