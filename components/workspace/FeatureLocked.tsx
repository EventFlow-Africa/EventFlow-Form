"use client";

/*
  The upgrade prompt for plan-gated pages (Automations, Team, ...).
  Place at: components/workspace/FeatureLocked.tsx
  Replaces AutomationsLocked.tsx, which you can delete.
*/

import { useCallback, useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import UpgradeModal from "./UpgradeModal";

export default function FeatureLocked({
  body,
  feature,
  planId = "influencer",
  title = "More possibilities with Influencer.",
}: {
  /** Sentence under the heading, e.g. "Team access is included with Creator and higher plans. ..." */
  body: string;
  /** Phrase used in the upgrade modal: "Creator includes {feature}." */
  feature: string;
  planId?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <section aria-labelledby="locked-title" className="mt-16 max-w-xl">
      <Lock className="size-12 text-[#2a55d4]" strokeWidth={1.5} aria-hidden />
      <h2 id="locked-title" className="mt-8 text-3xl font-semibold tracking-tight text-[#0b1437]">
        {title}
      </h2>
      <p className="mt-5 text-lg leading-relaxed text-[#5b6478]">{body}</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-8 inline-flex h-[52px] items-center gap-2.5 rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
      >
        Explore Influencer <ArrowRight className="size-5" aria-hidden />
      </button>

      {open && <UpgradeModal planId={planId} feature={feature} onClose={close} />}
    </section>
  );
}