import { randomUUID } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { getPlan, naira, priceFor } from "./plans";
import { applyDiscount, redeemReward, releaseReward, reserveReward } from "./referrals";
import { initializeTransaction, verifyTransaction } from "./paystack";
import { paymentReceivedEmail, planEndedEmail, planEndingEmail } from "./billing-email";

const users = adminDb.collection("users");
const payments = adminDb.collection("payments");
const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

export type Billing = "monthly" | "yearly";

/** Adds whole months, keeping the day sensible (31 Jan + 1 month = 28/29 Feb, not 3 March). */
export function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

const toDate = (t: unknown): Date | null => (t && typeof (t as Timestamp).toDate === "function" ? (t as Timestamp).toDate() : null);

/* ---------- what the billing page shows ---------- */

export async function getSubscription(workspaceId: string) {
  const snap = await users.doc(workspaceId).get();
  const ends = toDate(snap.get("planExpiresAt"));
  const active = !!ends && ends.getTime() > Date.now() && snap.get("plan") !== "free";
  const scheduled = snap.get("scheduledPlan") as { planId?: string; effectiveOn?: Timestamp } | undefined;
  return {
    billing: active ? ((snap.get("billing") as Billing | null) ?? null) : null,
    renewsOn: active ? ends!.toISOString() : undefined,
    scheduledChange:
      active && scheduled?.planId && toDate(scheduled.effectiveOn)
        ? { planId: scheduled.planId, effectiveOn: toDate(scheduled.effectiveOn)!.toISOString() }
        : undefined,
  };
}

/* ---------- 1. start a payment ---------- */

export async function startCheckout(input: {
  workspaceId: string;
  userId: string;
  email: string;
  planId: string;
  billing: Billing;
}): Promise<{ checkoutUrl: string }> {
  const plan = getPlan(input.planId);
  if (!plan || plan.monthly <= 0) throw new HttpError(400, "Choose a paid plan.");
  if (input.billing !== "monthly" && input.billing !== "yearly") throw new HttpError(400, "Choose monthly or yearly billing.");
  if (!input.email) throw new HttpError(400, "Your account needs an email address to pay.");

  const reference = `ef_${randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const { perMonth, yearly } = priceFor(plan, input.billing === "yearly");
  const fullNaira = input.billing === "yearly" ? yearly : perMonth;

  // Referral reward: set aside for this payment. It is only used up once Paystack confirms the money.
  const reward = await reserveReward(input.userId, reference, plan.id);
  const percent = reward?.percent ?? 0;
  const amountKobo = applyDiscount(fullNaira * 100, percent);
  if (amountKobo < 5000) throw new HttpError(400, "That amount is too small to charge.");

  await payments.doc(reference).set({
    workspaceId: input.workspaceId,
    userId: input.userId,
    email: input.email,
    planId: plan.id,
    billing: input.billing,
    fullAmountKobo: fullNaira * 100,
    amountKobo,
    discountPercent: percent,
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
  });

  try {
    const tx = await initializeTransaction({
      email: input.email,
      amountKobo,
      reference,
      callbackUrl: `${appUrl()}/dashboard/billing?reference=${reference}`,
      metadata: { workspaceId: input.workspaceId, plan: plan.id, billing: input.billing },
    });
    return { checkoutUrl: tx.authorization_url };
  } catch (err) {
    await payments.doc(reference).update({ status: "failed" }).catch(() => {});
    await releaseReward(reference).catch(() => {});
    throw err;
  }
}

/* ---------- 2. a payment succeeded ---------- */

export type PaymentResult = "paid" | "pending" | "failed";

/**
 * Checks a payment with Paystack and, if it really succeeded for the right amount, switches the plan on.
 * Safe to call any number of times and from both the webhook and the return page: it only ever pays out once.
 */
export async function fulfillPayment(reference: string, expectWorkspaceId?: string): Promise<PaymentResult> {
  const ref = payments.doc(reference);
  const first = await ref.get();
  if (!first.exists) return "failed";
  if (expectWorkspaceId && first.get("workspaceId") !== expectWorkspaceId) return "failed";
  if (first.get("status") === "paid") return "paid";

  const verified = await verifyTransaction(reference);
  if (verified.status !== "success") {
    if (verified.status === "failed") {
      await ref.update({ status: "failed" }).catch(() => {});
      await releaseReward(reference).catch(() => {});
      return "failed";
    }
    return "pending"; // still open or abandoned: the person may yet finish paying
  }

  const expected = Number(first.get("amountKobo"));
  if (verified.amount !== expected || verified.currency !== "NGN") {
    console.error("[billing] amount mismatch", reference, verified.amount, expected);
    await ref.update({ status: "mismatch" }).catch(() => {});
    return "failed";
  }

  const planId = String(first.get("planId"));
  const billing = first.get("billing") as Billing;
  const workspaceId = String(first.get("workspaceId"));
  let renewsOn = new Date();

  const won = await adminDb.runTransaction(async (tx) => {
    const pay = await tx.get(ref);
    if (pay.get("status") === "paid") return false;
    const userSnap = await tx.get(users.doc(workspaceId));

    // Paying again for the same plan before it ends adds on to the time left. Anything else starts today.
    const current = toDate(userSnap.get("planExpiresAt"));
    const sameRunning = userSnap.get("plan") === planId && !!current && current.getTime() > Date.now();
    renewsOn = addMonths(sameRunning ? current! : new Date(), billing === "yearly" ? 12 : 1);

    tx.update(ref, { status: "paid", paidAt: FieldValue.serverTimestamp() });
    tx.set(
      users.doc(workspaceId),
      {
        plan: planId,
        billing,
        planExpiresAt: Timestamp.fromDate(renewsOn),
        scheduledPlan: FieldValue.delete(),
        noticeStage: FieldValue.delete(),
      },
      { merge: true },
    );
    return true;
  });
  if (!won) return "paid";

  if (Number(first.get("discountPercent")) > 0) await redeemReward(reference).catch((e) => console.error("[billing] redeem failed", e));

  const plan = getPlan(planId);
  await paymentReceivedEmail(String(first.get("email")), {
    plan: plan?.name ?? planId,
    amount: naira(expected / 100),
    renewsOn,
    reference,
  });
  return "paid";
}

/* ---------- 3. switching to a cheaper plan later ---------- */

export async function scheduleDowngrade(workspaceId: string, planId: string): Promise<{ effectiveOn: string }> {
  const target = getPlan(planId);
  if (!target) throw new HttpError(400, "That plan wasn't found.");
  const snap = await users.doc(workspaceId).get();
  const ends = toDate(snap.get("planExpiresAt"));
  const current = getPlan(String(snap.get("plan") ?? "free"));
  if (!ends || ends.getTime() <= Date.now() || !current) throw new HttpError(400, "There's no paid plan to switch from.");
  if (target.monthly >= current.monthly) throw new HttpError(400, "Choose a cheaper plan, or upgrade instead.");

  await users.doc(workspaceId).set(
    { scheduledPlan: { planId: target.id, effectiveOn: Timestamp.fromDate(ends) } },
    { merge: true },
  );
  return { effectiveOn: ends.toISOString() };
}

export async function cancelScheduledChange(workspaceId: string): Promise<void> {
  await users.doc(workspaceId).set({ scheduledPlan: FieldValue.delete() }, { merge: true });
}

/* ---------- 4. daily clean-up: reminders and ended plans ---------- */

export async function runBillingMaintenance(): Promise<{ reminded: number; ended: number }> {
  const horizon = Timestamp.fromMillis(Date.now() + 7 * 86_400_000);
  const due = await users.where("planExpiresAt", "<=", horizon).limit(500).get();
  let reminded = 0;
  let ended = 0;

  for (const doc of due.docs) {
    const planId = String(doc.get("plan") ?? "free");
    const ends = toDate(doc.get("planExpiresAt"));
    if (!ends || planId === "free") continue;
    const plan = getPlan(planId);
    const email = String(doc.get("email") ?? "");
    const scheduled = doc.get("scheduledPlan") as { planId?: string } | undefined;
    const switchTo = scheduled?.planId ? getPlan(scheduled.planId)?.name : undefined;
    const msLeft = ends.getTime() - Date.now();

    if (msLeft <= 0) {
      await doc.ref.set(
        {
          plan: "free",
          lastPlan: planId,
          billing: null,
          planExpiresAt: FieldValue.delete(),
          scheduledPlan: FieldValue.delete(),
          noticeStage: FieldValue.delete(),
        },
        { merge: true },
      );
      await planEndedEmail(email, { plan: plan?.name ?? planId, endsOn: ends, uid: doc.id, switchTo });
      ended++;
      continue;
    }

    const stage = Number(doc.get("noticeStage") ?? 0);
    const want = msLeft <= 86_400_000 ? 2 : 1; // 7 days before, then the last day
    if (stage < want) {
      await doc.ref.set({ noticeStage: want }, { merge: true });
      await planEndingEmail(email, { plan: plan?.name ?? planId, endsOn: ends, stage: want, uid: doc.id, switchTo });
      reminded++;
    }
  }
  return { reminded, ended };
}