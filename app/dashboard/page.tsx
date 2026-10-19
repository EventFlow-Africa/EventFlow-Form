import { Suspense } from "react";
import { getOverview } from "@/lib/workspace-data";
import { getWorkspaceUser } from "@/lib/workspace-session";
import { Inbox, FileText } from "lucide-react";
import { RecentForms, Stat } from "@/components/workspace/OverviewSections";
import { CreateFormFab } from "@/components/workspace/CreateFormFab";

async function OverviewContent() {
  const [user, overview] = await Promise.all([getWorkspaceUser(), getOverview()]);
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="pb-28">
      {/* Header */}
      <div>
        <p className="text-base text-[#5b6478]">Your workspace</p>
        <h1 className="font-dela mt-2 text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
          Good to see you, {firstName}.
        </h1>
        <p className="mt-4 text-lg text-[#5b6478]">What will your next form make possible?</p>
      </div>

      {/* Stats */}
      <section aria-label="Totals" className="grid gap-6 py-10 sm:grid-cols-3">
        <Stat icon={FileText} label="Forms" value={overview.stats.forms} />
        <Stat icon={Inbox} label="Total responses" value={overview.stats.totalResponses} />
        <Stat icon={Inbox} label="Responses this week" value={overview.stats.responsesThisWeek} />
      </section>

      {/* Recent forms (full width now) */}
      <div className="mt-4">
        <RecentForms forms={overview.recentForms} />
      </div>

      {/* Floating create button */}
      <CreateFormFab />
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={null}>
      <OverviewContent />
    </Suspense>
  );
}