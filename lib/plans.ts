/*
  Plans, defined once. Used by the pricing page and the upgrade modal.
  Place at: lib/plans.ts
*/

export type Plan = {
  id: string;
  name: string;
  tagline: string;
  /** Price in naira per month when billed monthly */
  monthly: number;
  freeNote?: string;
  cta: string;
  badge?: string;
  featured?: boolean;
  features: string[];
};

export const ANNUAL_DISCOUNT = 0.12;

export const PLANS: Plan[] = [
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

export const getPlan = (id: string) => PLANS.find((p) => p.id === id);

export const naira = (n: number) => `₦${n.toLocaleString("en-US")}`;

/** Price per month, and the total for a year, for the chosen billing period. */
export function priceFor(plan: Plan, annual: boolean) {
  const perMonth = annual ? Math.round(plan.monthly * (1 - ANNUAL_DISCOUNT)) : plan.monthly;
  return { perMonth, yearly: perMonth * 12 };
}