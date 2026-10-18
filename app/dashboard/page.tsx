/*
  Place at: app/dashboard/page.tsx
*/

import Link from "next/link";
import { Inbox, FileText, Plus } from "lucide-react";
import { PlanPanel, RecentForms, StartWithIdea, Stat } from "@/components/workspace/OverviewSections";
import { getOverview } from "@/lib/workspace-data";
import { getWorkspaceUser } from "@/lib/workspace-session";

export default async function OverviewPage() {
  const [user, overview] = await Promise.all([getWorkspaceUser(), getOverview()]);
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-base text-[#5b6478]">Your workspace</p>
          <h1 className="font-dela mt-2 text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
            Good to see you, {firstName}.
          </h1>
          <p className="mt-4 text-lg text-[#5b6478]">What will your next form make possible?</p>
        </div>
        <Link
          href="/dashboard/forms/new"
          className="inline-flex items-center gap-2.5 rounded-xl bg-[#14246b] px-6 py-3.5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
        >
          <Plus className="size-5" aria-hidden /> Create form
        </Link>
      </div>

      <StartWithIdea />

      {/* Stats */}
      <section aria-label="Totals" className="grid gap-8 border-b border-[#e3e8f0] py-10 sm:grid-cols-3">
        <Stat icon={FileText} label="Forms" value={overview.stats.forms} />
        <Stat icon={Inbox} label="Total responses" value={overview.stats.totalResponses} />
        <Stat icon={Inbox} label="Responses this week" value={overview.stats.responsesThisWeek} />
      </section>

      {/* Recent forms + plan */}
      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-8">
        <RecentForms forms={overview.recentForms} />
        <PlanPanel plan={overview.plan} />
      </div>
    </>
  );
}