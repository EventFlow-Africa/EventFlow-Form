import { Suspense } from "react";
import type { Metadata } from "next";
import DomainsManager from "@/components/workspace/DomainsManager";
import FeatureLocked from "@/components/workspace/FeatureLocked";
import { getDomains } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Custom domains | EventFlow Forms",
};

async function DomainsContent() {
  const data = await getDomains();

  return (
    <div className="max-w-5xl">
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        Your forms. Your address.
      </h1>
      <p className="mt-4 text-lg text-[#5b6478]">Make every link feel like part of your brand.</p>

      {data.canUse ? (
        <DomainsManager initial={data.domains} />
      ) : (
        <FeatureLocked
          feature="custom domains"
          planId="creator"
          body="Custom domains are included with Creator and higher plans. Your current forms and responses stay in your workspace."
        />
      )}
    </div>
  );
}

export default function DomainsPage() {
  return (
    <Suspense fallback={null}>
      <DomainsContent />
    </Suspense>
  );
}