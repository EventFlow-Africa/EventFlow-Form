"use client";

/*
  "Make room for more with Creator": plan summary, billing period, then checkout.
  Place at: components/workspace/UpgradeModal.tsx
*/

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { ANNUAL_DISCOUNT, getPlan, naira, priceFor } from "@/lib/plans";
import { startUpgrade } from "@/lib/workspace-client";

export default function UpgradeModal({
  planId = "creator",
  feature = "email sequences and automation",
  onClose,
}: {
  planId?: string;
  /** What the person is trying to unlock, e.g. "team access" */
  feature?: string;
  onClose: () => void;
}) {
  const plan = getPlan(planId);
  const [annual, setAnnual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!plan) return null;
  const { perMonth, yearly } = priceFor(plan, annual);
  const savingPct = Math.round(ANNUAL_DISCOUNT * 100);

  const upgrade = async () => {
    setError("");
    setBusy(true);
    try {
      const { checkoutUrl } = await startUpgrade({ plan: plan.id, billing: annual ? "yearly" : "monthly" });
      window.location.assign(checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start checkout. Please try again.");
      setBusy(false);
    }
  };

  const pill = (on: boolean) =>
    `rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
      on ? "border-[#14246b] bg-[#14246b] text-white" : "border-[#e3e8f0] bg-white text-[#0b1437] hover:border-[#14246b]"
    }`;

  return (
    <Modal
      title={`Make room for more with ${plan.name}`}
      description={`${plan.name} includes ${feature}. Your current work stays exactly where you left it.`}
      onClose={onClose}
      maxWidth="max-w-[34rem]"
    >
      <div role="group" aria-label="Billing period" className="flex flex-wrap gap-3">
        <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)} className={pill(!annual)}>
          Monthly
        </button>
        <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)} className={pill(annual)}>
          Annual · save {savingPct}%
        </button>
      </div>

      <p className="mt-8 flex items-baseline gap-2">
        <span className="text-5xl font-semibold tracking-tight text-[#0b1437]">{naira(perMonth)}</span>
        <span className="text-base text-[#5b6478]">/ month</span>
      </p>
      {annual && <p className="mt-2 text-sm text-[#5b6478]">{naira(yearly)} billed yearly</p>}

      <ul className="mt-7 space-y-3">
        {plan.features.slice(0, 3).map((f) => (
          <li key={f} className="flex items-center gap-3 text-base text-[#0b1437]">
            <Check className="size-4 shrink-0 text-[#12805c]" aria-hidden /> {f}
          </li>
        ))}
      </ul>

      <div className="mt-7 rounded-xl border border-[#f0d9a0] bg-[#fff1cf] px-5 py-4">
        <p className="text-base font-semibold text-[#0b1437]">Before you pay</p>
        <p className="mt-1 text-base leading-relaxed text-[#0b1437]">
          You&apos;ll review and confirm payment on the next step. Your plan changes once payment is confirmed.
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={upgrade}
        disabled={busy}
        className="mt-6 flex h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#14246b] text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
      >
        <ArrowRight className="size-5" aria-hidden /> {busy ? "Opening checkout…" : `Upgrade to ${plan.name}`}
      </button>
    </Modal>
  );
}