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