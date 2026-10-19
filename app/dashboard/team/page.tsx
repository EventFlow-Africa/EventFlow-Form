import { Suspense } from "react";
import type { Metadata } from "next";
import FeatureLocked from "@/components/workspace/FeatureLocked";
import JoinWorkspace from "@/components/workspace/JoinWorkspace";
import LeaveWorkspace from "@/components/workspace/LeaveWorkspace";
import TeamManager from "@/components/workspace/TeamManager";
import { getTeam } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Team | EventFlow Forms",
};

async function TeamContent() {
  const data = await getTeam();

  return (
    <div className="max-w-5xl">
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">Better together.</h1>
      <p className="mt-4 text-lg text-[#5b6478]">A shared workspace, with the right access for each person.</p>

      {data.canUse ? (
        <TeamManager initial={data} />
      ) : (
        <FeatureLocked
          feature="team access"
          body="Team access is included with Creator and higher plans. Your current forms and responses stay in your workspace."
        />
      )}

      {data.role !== "owner" && <LeaveWorkspace />}

      {/* Anyone can join someone else's workspace, whatever their own plan. */}
      <Suspense fallback={null}>
        <JoinWorkspace />
      </Suspense>
    </div>
  );
}

export default function TeamPage() {
  return (
    <Suspense fallback={null}>
      <TeamContent />
    </Suspense>
  );
}