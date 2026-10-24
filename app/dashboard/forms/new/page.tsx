import type { Metadata } from "next";
import { Suspense } from "react";
import DesignLockNote from "@/components/workspace/DesignLockNote";
import StartOptions from "@/components/workspace/StartOptions";
import WorkspaceTemplates from "@/components/workspace/WorkspaceTemplates";

export const metadata: Metadata = { title: "Create a form | EventFlow Forms" };

export default function CreateFormPage() {
  return (
    <>
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">Create a form</h1>
      <p className="mt-3 text-lg text-[#5b6478]">
        Choose how you&apos;d like to start. You can edit everything afterwards.
      </p>

      <StartOptions />

      <section aria-labelledby="templates-title" className="mt-14">
        <h2 id="templates-title" className="text-2xl font-semibold tracking-tight text-[#0b1437]">
          Start from a template
        </h2>
        <p className="mt-2 text-base text-[#5b6478]">Ready-made structures you can customise in this builder.</p>
                <Suspense fallback={null}>
          <DesignLockNote />
        </Suspense>
        <div className="mt-8">
          <WorkspaceTemplates />
        </div>
      </section>
    </>
  );
}