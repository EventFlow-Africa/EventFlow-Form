/*
  Place at: app/dashboard/templates/page.tsx
*/

import type { Metadata } from "next";
import { Suspense } from "react";
import DesignLockNote from "@/components/workspace/DesignLockNote";
import WorkspaceTemplates from "@/components/workspace/WorkspaceTemplates";
import { CreateFormFab } from "@/components/workspace/CreateFormFab";

export const metadata: Metadata = {
  title: "Templates | EventFlow Forms",
};

export default function DashboardTemplatesPage() {
  return (
    <>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2a55d4]">The template collection</p>
      <h1 className="font-dela mt-3 text-3xl font-normal text-[#0b1437] sm:text-4xl">
        A head start for every idea.
      </h1>

      <Suspense fallback={null}>
        <DesignLockNote />
      </Suspense>
      <div className="mt-8">
        <WorkspaceTemplates />
      </div>
      <CreateFormFab />
    </>
  );
}