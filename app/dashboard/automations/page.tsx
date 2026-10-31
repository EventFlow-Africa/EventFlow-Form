import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import AutomationFormPicker from "@/components/workspace/AutomationFormPicker";
import FeatureLocked from "@/components/workspace/FeatureLocked";
import SequenceEditor from "@/components/workspace/SequenceEditor";
import { getAutomations } from "@/lib/workspace-data";

export const metadata: Metadata = { title: "Automations | EventFlow Forms" };

async function AutomationsContent({ searchParams }: { searchParams: Promise<{ form?: string | string[] }> }) {
  const { form } = await searchParams;
  const data = await getAutomations(typeof form === "string" ? form : undefined);

  return (
    <div className="max-w-5xl">
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        Keep the conversation going.
      </h1>
      <p className="mt-4 text-lg text-[#5b6478]">A thoughtful follow-up, at the right time.</p>

      {!data.canUse ? (
        <FeatureLocked
          feature="email sequences and automation"
          planId="influencer"
          body="Email sequences and automation are included with the Influencer plan. Your current forms and responses stay in your workspace."
        />
      ) : !data.formId ? (
        <p className="mt-10 text-base text-[#5b6478]">
          Create a form first. Then you can set up the emails its respondents receive.{" "}
          <Link href="/dashboard/forms" className="font-medium text-[#14246b] underline">
            Go to your forms
          </Link>
        </p>
      ) : (
        <>
          <AutomationFormPicker forms={data.forms} selectedId={data.formId} />
          <SequenceEditor
            key={data.formId}
            formId={data.formId}
            formTitle={data.formTitle}
            initial={data.sequence}
            emailProviderConnected={data.emailProviderConnected}
          />
        </>
      )}
    </div>
  );
}

export default function AutomationsPage({ searchParams }: { searchParams: Promise<{ form?: string | string[] }> }) {
  return (
    <Suspense fallback={null}>
      <AutomationsContent searchParams={searchParams} />
    </Suspense>
  );
}