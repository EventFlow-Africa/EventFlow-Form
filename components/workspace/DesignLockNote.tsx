import Link from "next/link";
import { Lock } from "lucide-react";
import { capabilitiesFor } from "@/lib/plans";
import { getWorkspaceUser } from "@/lib/workspace-session";

/** Tells people on Free that template designs start on Builder. Shows nothing on paid plans. */
export default async function DesignLockNote() {
  const user = await getWorkspaceUser();
  if (capabilitiesFor(user.planId).branding) return null;

  return (
    <p className="mb-6 flex items-start gap-3 rounded-xl border border-[#e3e8f0] bg-white px-4 py-3 text-sm text-[#0b1437]">
      <Lock className="mt-0.5 size-4 shrink-0 text-[#2a55d4]" aria-hidden />
      <span>
        Template designs (colours, backgrounds and headers) are available on Builder and above. On Free you get the
        template&apos;s questions with the standard look.{" "}
        <Link href="/dashboard/billing" className="font-medium text-[#14246b] underline">
          See plans
        </Link>
      </span>
    </p>
  );
}