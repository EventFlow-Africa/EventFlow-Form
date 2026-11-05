import type { Metadata } from "next";
import { Suspense } from "react";
import BillingPlans from "@/components/workspace/BillingPlans";

import { FORMS_CEILING, getPlan } from "@/lib/plans";
import { getBilling } from "@/lib/workspace-data";

export const metadata: Metadata = { title: "Billing | EventFlow Forms" };

const num = (n: number) => n.toLocaleString("en-US");
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

async function BillingContent() {
  const billing = await getBilling();
  const plan = getPlan(billing.planId) ?? getPlan("free")!;

  const rows = [
    // Every plan can make unlimited forms, so show the count without a limit.
    { label: "Forms", used: billing.usage.forms, limit: plan.limits.forms, unlimited: plan.limits.forms >= FORMS_CEILING },
    { label: "Submissions / month", used: billing.usage.submissions, limit: plan.limits.submissions, unlimited: false },
    { label: "Workspace seats", used: billing.usage.seats, limit: plan.limits.seats, unlimited: false },
  ];

  return (
    <div className="max-w-5xl">
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        Your plan. Your pace.
      </h1>
      <p className="mt-4 text-lg text-[#5b6478]">
        Currently on {plan.name}. Your forms and responses stay yours at every stage.
      </p>

      <dl className="mt-10 grid gap-8 border-y border-[#e3e8f0] py-8 sm:grid-cols-3">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="text-base text-[#5b6478]">{r.label}</dt>
            <dd className="mt-3 text-3xl font-semibold tracking-tight text-[#0b1437]">
              {r.unlimited ? (
                <>
                  {num(r.used)} <span className="text-lg font-normal text-[#5b6478]">· Unlimited</span>
                </>
              ) : (
                <>
                  {num(r.used)} / {num(r.limit)}
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {billing.renewsOn && plan.monthly > 0 && (
        <p className="mt-4 text-sm text-[#5b6478]">
          Your {plan.name} plan is active until {formatDate(billing.renewsOn)}. Renew before then to keep it.
        </p>
      )}

      <BillingPlans data={billing} />
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={null}>
      <BillingContent />
    </Suspense>
  );
}