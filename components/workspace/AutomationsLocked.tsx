"use client";

/*
  What people on Free and Builder see instead of the sequence editor.
  Place at: components/workspace/AutomationsLocked.tsx
*/

import { useCallback, useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import UpgradeModal from "./UpgradeModal";

export default function AutomationsLocked() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <section aria-labelledby="locked-title" className="mt-16 max-w-xl">
      <Lock className="size-12 text-[#2a55d4]" strokeWidth={1.5} aria-hidden />
      <h2 id="locked-title" className="mt-8 text-3xl font-semibold tracking-tight text-[#0b1437]">
        More possibilities with Creator.
      </h2>
      <p className="mt-5 text-lg leading-relaxed text-[#5b6478]">
        Email sequences and automation are included with Creator and higher plans. Your current forms and responses
        stay in your workspace.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-8 inline-flex h-[52px] items-center gap-2.5 rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
      >
        Explore Creator <ArrowRight className="size-5" aria-hidden />
      </button>

      {open && <UpgradeModal onClose={close} />}
    </section>
  );
}