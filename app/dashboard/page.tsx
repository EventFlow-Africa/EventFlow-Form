import Link from "next/link";
import { Suspense } from "react";
import { getOverview } from "@/lib/workspace-data";
import { getWorkspaceUser } from "@/lib/workspace-session";
import { getSession } from "@/lib/session";
import { loadConversation } from "@/lib/builder-store";
import { ArrowRight, Inbox, FileText, MessageCircle } from "lucide-react";
import { RecentForms, Stat } from "@/components/workspace/OverviewSections";
import { CreateFormFab } from "@/components/workspace/CreateFormFab";

/** True when this person has an AI chat saved. A problem here must never break the dashboard. */
async function hasSavedChat(): Promise<boolean> {
  try {
    const session = await getSession();
    if (!session) return false;
    const chat = await loadConversation(session.uid);
    return chat.messages.length > 0;
  } catch {
    return false;
  }
}

async function OverviewContent() {
  const [user, overview, savedChat] = await Promise.all([getWorkspaceUser(), getOverview(), hasSavedChat()]);
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="pb-28">
      {/* Header */}
      <div>
        <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
          Good to see you, {firstName}.
        </h1>
        <p className="mt-4 text-lg text-[#5b6478]">What will your next form make possible?</p>

        {/* Quiet shortcut back to the AI chat. Small on purpose, so the Create button stays the main action. */}
        {savedChat && (
          <Link
            href="/dashboard/build"
            className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#14246b] transition hover:underline"
          >
            <MessageCircle className="size-4" aria-hidden />
            Continue your conversation
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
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