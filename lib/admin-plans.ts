// Admin helpers built on the real plan table in lib/plans.ts (the single source of truth).
import { PLANS } from "./plans";

// Same order that capabilitiesFor() in lib/plans.ts uses. If you ever add a plan,
// add it here and in that function.
export const PLAN_IDS = ["free", "builder", "creator", "influencer"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const isPlanId = (v: unknown): v is PlanId =>
  typeof v === "string" && (PLAN_IDS as readonly string[]).includes(v);

/** Missing or unknown plan values count as free. */
export const planOf = (v: unknown): PlanId => (isPlanId(v) ? v : "free");

function fromPlans<T>(pick: (p: (typeof PLANS)[number]) => T): Record<PlanId, T> {
  const out = {} as Record<PlanId, T>;
  for (const id of PLAN_IDS) {
    const plan = PLANS.find((p) => p.id === id);
    if (!plan) throw new Error(`Plan "${id}" is missing from lib/plans.ts`);
    out[id] = pick(plan);
  }
  return out;
}

export const PLAN_PRICES: Record<PlanId, number> = fromPlans((p) => p.monthly);
export const PLAN_LIMITS: Record<PlanId, { forms: number; submissions: number; seats: number }> = fromPlans(
  (p) => p.limits,
);


import type { DurationId } from "@/components/admin/types";

const MONTHS: Record<Exclude<DurationId, "none">, number> = { "1m": 1, "3m": 3, "6m": 6, "1y": 12 };

export const isDurationId = (v: unknown): v is DurationId => v === "none" || (typeof v === "string" && v in MONTHS);

/** The end date for a duration, counted from now in calendar months (31 Jan + 1 month = 28/29 Feb). */
export function expiryFor(d: DurationId, from = new Date()): Date | null {
  if (d === "none") return null;
  const x = new Date(from);
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + MONTHS[d]);
  const lastDay = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, lastDay));
  return x;
}