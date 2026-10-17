"use client";

/*
  Place at: app/pricing/page.tsx
*/

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import Navbar from "@/components/Navbar";

type Plan = {
  id: string;
  name: string;
  tagline: string;
  monthly: number;
  freeNote?: string;
  cta: string;
  badge?: string;
  featured?: boolean;
  features: string[];
};

const ANNUAL_DISCOUNT = 0.12;

const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Your first idea, brought to life.",
    monthly: 0,
    freeNote: "Free forever · renews monthly",
    cta: "Start for free",
    features: [
      "2 forms",
      "100 submissions / month",
      "1 workspace member",
      "AI form builder & templates",
      "EventFlow standard branding",
    ],
  },
  {
    id: "builder",
    name: "Builder",
    tagline: "A stronger brand. Better connections.",
    monthly: 3800,
    cta: "Choose Builder",
    features: [
      "5 forms",
      "5,000 submissions / month",
      "1 workspace member",
      "AI form builder & templates",
      "Custom branding & watermark removal",
      "External redirects",
      "Contacts & confirmation email",
    ],
  },
  {
    id: "creator",
    name: "Creator",
    tagline: "For teams ready to grow together.",
    monthly: 8000,
    cta: "Choose Creator",
    badge: "For growing teams",
    featured: true,
    features: [
      "15 forms",
      "12,000 submissions / month",
      "5 workspace members",
      "AI form builder & templates",
      "Custom branding & watermark removal",
      "External redirects",
      "Contacts & confirmation email",
      "Conditional redirects & embedding",
      "Custom domains & email sequences",
      "Team permissions",
    ],
  },
  {
    id: "influencer",
    name: "Influencer",
    tagline: "More reach. More possibilities.",
    monthly: 15000,
    cta: "Choose Influencer",
    features: [
      "30 forms",
      "30,000 submissions / month",
      "12 workspace members",
      "AI form builder & templates",
      "Custom branding & watermark removal",
      "External redirects",
      "Contacts & confirmation email",
      "Conditional redirects & embedding",
      "Custom domains & email sequences",
      "Team permissions",
    ],
  },
];

const naira = (n: number) => `₦${n.toLocaleString("en-US")}`;

export default function PricingPage() {
  const [annual, setAnnual] = useState(false);

  return (
    <>
      <Navbar />

      <main className="bg-[#f6f8fc]">
        <div className="mx-auto max-w-6xl px-5 pb-20 pt-20">
          {/* Heading */}
          <div className="mx-auto max-w-xl text-center">
            <p className="text-sm font-medium text-[#2a55d4]">A plan for your next chapter</p>
            <h1 className="font-dela mt-4 text-3xl font-normal text-[#0b1437] sm:text-5xl">
              Start free. Grow at your pace.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#5b6478]">
              Straightforward plans in naira. No unlimited promises, just room for what matters.
            </p>
          </div>

          {/* Billing toggle */}
          <div className="mt-10 flex justify-center">
            <div
              role="group"
              aria-label="Billing period"
              className="inline-flex rounded-xl border border-[#e3e8f0] bg-white p-1"
            >
              <button
                type="button"
                aria-pressed={!annual}
                onClick={() => setAnnual(false)}
                className={`rounded-lg px-5 py-2.5 text-sm font-medium transition ${
                  !annual ? "bg-[#14246b] text-white" : "text-[#5b6478] hover:text-[#0b1437]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={annual}
                onClick={() => setAnnual(true)}
                className={`rounded-lg px-5 py-2.5 text-sm font-medium transition ${
                  annual ? "bg-[#14246b] text-white" : "text-[#5b6478] hover:text-[#0b1437]"
                }`}
              >
                Annual · save {Math.round(ANNUAL_DISCOUNT * 100)}%
              </button>
            </div>
          </div>

          {/* Plans */}
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {PLANS.map((p) => {
              const perMonth = annual ? Math.round(p.monthly * (1 - ANNUAL_DISCOUNT)) : p.monthly;
              const yearly = perMonth * 12;
              const billing = annual ? "yearly" : "monthly";

              return (
                <section
                  key={p.id}
                  aria-labelledby={`plan-${p.id}`}
                  className={`flex flex-col rounded-2xl border bg-white p-8 ${
                    p.featured
                      ? "border-[#2a55d4]/60 shadow-xl shadow-[#14246b]/10"
                      : "border-[#e3e8f0]"
                  }`}
                >
                  {p.badge && (
                    <span className="mb-4 w-fit rounded-md bg-[#e3ebfb] px-2.5 py-1 text-xs font-medium text-[#14246b]">
                      {p.badge}
                    </span>
                  )}

                  <h2 id={`plan-${p.id}`} className="text-2xl font-semibold tracking-tight text-[#0b1437]">
                    {p.name}
                  </h2>
                  <p className="mt-2 text-sm text-[#5b6478]">{p.tagline}</p>

                  <div className="mt-12">
                    <p className="text-5xl font-semibold tracking-tight text-[#0b1437]">{naira(perMonth)}</p>
                    <p className="mt-2 text-xs text-[#5b6478]">
                      {p.monthly === 0
                        ? p.freeNote
                        : annual
                          ? `per month · ${naira(yearly)} billed yearly`
                          : "per month"}
                    </p>
                  </div>

                  <ul className="mb-10 mt-9 space-y-3.5">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-center gap-3 text-sm text-[#0b1437]">
                        <Check className="size-4 shrink-0 text-[#12805c]" aria-hidden /> {f}
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={`/signup?plan=${p.id}&billing=${billing}`}
                    className={`mt-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium transition ${
                      p.featured
                        ? "bg-[#14246b] text-white hover:bg-[#0b1437]"
                        : "border border-[#e3e8f0] bg-white text-[#0b1437] shadow-sm hover:border-[#14246b]"
                    }`}
                  >
                    {p.cta} <ArrowRight className="size-4" />
                  </Link>
                </section>
              );
            })}
          </div>

          <p className="mx-auto mt-10 max-w-3xl text-center text-sm text-[#5b6478]">
            Prototype upgrades are simulated. No payment is collected. All plans are billed monthly, or yearly with a{" "}
            {Math.round(ANNUAL_DISCOUNT * 100)}% saving. Allowances renew every month.
          </p>
        </div>
      </main>
    </>
  );
}