/*
  Plans, defined once. Used by the pricing page, the upgrade modal and Billing.
  Place at: lib/plans.ts
*/

export type PlanLimits = {
  forms: number;
  /** per month */
  submissions: number;
  /** workspace members */
  seats: number;
  /** Space for files that people upload through forms, in megabytes */
  storageMb: number;
};

export type Plan = {
  id: string;
  name: string;
  tagline: string;
  /** Price in naira per month when billed monthly */
  monthly: number;
  limits: PlanLimits;
  freeNote?: string;
  cta: string;
  badge?: string;
  featured?: boolean;
  features: string[];
};

export const ANNUAL_DISCOUNT = 0.12;

/**
 * Every plan can create unlimited forms; what a plan limits is submissions per month, counted across all forms.
 * This number is only a safety ceiling for the database. Show it as "Unlimited", never as "x of 500".
 */
export const FORMS_CEILING = 500;
export const formsLimitLabel = (n: number) => (n >= FORMS_CEILING ? "Unlimited" : n.toLocaleString("en-US"));

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Your first idea, brought to life.",
    monthly: 0,
    limits: { forms: FORMS_CEILING, submissions: 100, seats: 1, storageMb: 100 },
    freeNote: "Free forever · renews monthly",
    cta: "Start for free",
    features: [
      "Unlimited forms",
      "100 submissions / month",
      "1 workspace member",
      "100 MB file storage",
      "AI form builder & templates",
      "External redirects",
      "Embed on your website",
      "Custom design: colours, fonts & templates",
    ],
  },
  {
    id: "builder",
    name: "Builder",
    tagline: "A stronger brand. Better connections.",
    monthly: 3800,
    limits: { forms: FORMS_CEILING, submissions: 5000, seats: 1, storageMb: 800 },
    cta: "Choose Builder",
    features: [
      "Unlimited forms",
      "5,000 submissions / month",
      "1 workspace member",
      "800 MB file storage",
      "AI form builder & templates",
      "Custom design: colours, fonts & templates",
      "Remove EventFlow watermark",
      "External redirects",
      "Contacts & confirmation email",
    ],
  },
  {
    id: "creator",
    name: "Creator",
    tagline: "For teams ready to grow together.",
    monthly: 8000,
    limits: { forms: FORMS_CEILING, submissions: 12000, seats: 5, storageMb: 1500 },
    cta: "Choose Creator",
    badge: "For growing teams",
    featured: true,
    features: [
      "Unlimited forms",
      "12,000 submissions / month",
      "5 workspace members",
      "1.5 GB file storage",
      "AI form builder & templates",
      "Custom design: colours, fonts & templates",
      "Remove EventFlow watermark",
      "External redirects",
      "Contacts & confirmation email",
      "Conditional redirects",
      "Custom domains",
      "Team permissions",
    ],
  },
  {
    id: "influencer",
    name: "Influencer",
    tagline: "More reach. More possibilities.",
    monthly: 15000,
    limits: { forms: FORMS_CEILING, submissions: 30000, seats: 12, storageMb: 3000 },
    cta: "Choose Influencer",
    features: [
      "Unlimited forms",
      "30,000 submissions / month",
      "12 workspace members",
      "3 GB file storage",
      "AI form builder & templates",
      "Custom design: colours, fonts & templates",
      "Remove EventFlow watermark",
      "External redirects",
      "Contacts & confirmation email",
      "Conditional redirects",
      "Custom domains & email sequences",
      "Team permissions",
    ],
  },
];

export const getPlan = (id: string) => PLANS.find((p) => p.id === id);

/** How many bytes of uploaded files a plan can keep. */
export const storageLimitBytes = (planId: string) => ((getPlan(planId) ?? PLANS[0]).limits.storageMb) * 1024 * 1024;

/** 1536000 -> "1.5 MB" */
export function formatBytes(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace(/\.0$/, "")} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1).replace(/\.0$/, "")} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

export const naira = (n: number) => `₦${n.toLocaleString("en-US")}`;

/** Price per month, and the total for a year, for the chosen billing period. */
export function priceFor(plan: Plan, annual: boolean) {
  const perMonth = annual ? Math.round(plan.monthly * (1 - ANNUAL_DISCOUNT)) : plan.monthly;
  return { perMonth, yearly: perMonth * 12 };
}

export type Capabilities = {
  branding: boolean;
  redirects: boolean;
  confirmationEmail: boolean;
  conditionalRedirects: boolean;
  embed: boolean;
};

/** What the form editor unlocks on each plan. Enforce the same rules on the server. */
export function capabilitiesFor(planId: string): Capabilities {
  const rank = ["free", "builder", "creator", "influencer"].indexOf(planId);
  return {
    branding: rank >= 1, // hides the "Powered by EventFlow" footer. Design itself is free on every plan.
    redirects: true, // external redirects are free on every plan
    confirmationEmail: rank >= 1,
    conditionalRedirects: rank >= 2,
    embed: true, // embedding on other websites is free on every plan
  };
}

/** Email sequences and automation are included on Influencer only. */
export const hasAutomations = (planId: string) => ["influencer"].includes(planId);


/** Embedding forms on other websites is free on every plan. */
export const hasEmbedding = (planId: string) => capabilitiesFor(planId).embed;

/** Custom domains are included from Creator upwards. */
export const hasCustomDomains = (planId: string) => ["creator", "influencer"].includes(planId);