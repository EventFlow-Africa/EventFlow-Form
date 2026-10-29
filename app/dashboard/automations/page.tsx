import { Suspense } from "react";
import type { Metadata } from "next";
import FeatureLocked from "@/components/workspace/FeatureLocked";
import SequenceEditor from "@/components/workspace/SequenceEditor";
import { getAutomations } from "@/lib/workspace-data";

export const metadata: Metadata = { title: "Automations | EventFlow Forms" };

async function AutomationsContent() {
  const data = await getAutomations();

  return (
    <div className="max-w-5xl">
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        Keep the conversation going.
      </h1>
      <p className="mt-4 text-lg text-[#5b6478]">A thoughtful follow-up, at the right time.</p>

      {data.canUse ? (
        <SequenceEditor initial={data.sequence} emailProviderConnected={data.emailProviderConnected} />
      ) : (
        <FeatureLocked
          feature="email sequences and automation"
          planId="influencer"
          body="Email sequences and automation are included with the Influencer plan. Your current forms and responses stay in your workspace."
        />
      )}
    </div>
  );
}

export default function AutomationsPage() {
  return (
    <Suspense fallback={null}>
      <AutomationsContent />
    </Suspense>
  );
}