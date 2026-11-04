import { createHash, randomInt } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";

/* ================================================================================================
   BUSINESS RULES: everything you may want to change is in this block.
   The ones marked UNDECIDED have a placeholder value so the code can run. Please confirm each.
   ================================================================================================ */

/** Successful referrals needed to earn a reward. */
export const REFERRALS_NEEDED = 4;

/** Discount, in percent, on the next plan purchase. Each reward is used once, on one subscription. */
export const DISCOUNT_PERCENT = 50;

/** Decided: every further group of 4 successful referrals earns a new one-time reward. */
export const ALLOW_MULTIPLE_REWARDS = true;

/** UNDECIDED: days a reward stays usable after it is earned. 0 = it never expires. */
export const REWARD_VALID_DAYS = 0;

/** UNDECIDED: more referred sign-ups than this from one network address (per referrer) are held for review. */
export const SAME_NETWORK_LIMIT = 3;

/** A checkout that reserved a reward but never finished frees it again after this many minutes. */
const RESERVATION_MINUTES = 60;

/* ================================================================================================ */

const users = adminDb.collection("users");
const codes = adminDb.collection("referral_codes");
const referrals = adminDb.collection("referrals");
const rewards = adminDb.collection("referral_rewards");
const forms = adminDb.collection("forms");

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I
export const CODE_RE = /^[A-Z0-9]{6,12}$/;
export const makeCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const isAlreadyExists = (err: unknown) =>
  (err as { code?: unknown })?.code === 6 || /already exists/i.test(String((err as Error)?.message ?? ""));

/* ---------- small helpers (exported so they can be tested) ---------- */

/** Treats a+tag@gmail.com, a.b@gmail.com and ab@googlemail.com as the same person. */
export function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at < 1) return email;
  let local = email.slice(0, at).split("+")[0];
  let domain = email.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}

export function maskEmail(raw: string): string {
  const at = raw.indexOf("@");
  if (at < 1) return "Friend";
  return `${raw[0]}${"*".repeat(Math.min(at - 1, 5))}${raw.slice(at)}`;
}

/** Price after the discount, in whole units (naira or kobo, whichever the caller uses). */
export const applyDiscount = (amount: number, percent: number) => Math.round((amount * (100 - percent)) / 100);

const hashIp = (ip: string) =>
  !ip || ip === "unknown"
    ? ""
    : createHash("sha256").update(`${ip}|${process.env.REFERRAL_SALT ?? "eventflow"}`).digest("hex").slice(0, 32);

/** Reads the referral code that the browser saved when a friend opened the link. */
export function readReferralCookie(request: Request): string | null {
  const m = /(?:^|;\s*)ef_ref=([A-Za-z0-9]{6,12})(?:;|$)/.exec(request.headers.get("cookie") ?? "");
  return m ? m[1].toUpperCase() : null;
}

/* ---------- 1. every person gets a unique code and link ---------- */

export async function ensureReferralCode(userId: string): Promise<string> {
  const ref = users.doc(userId);
  const snap = await ref.get();
  const existing = snap.get("referralCode");
  if (typeof existing === "string" && CODE_RE.test(existing)) return existing;

  for (let i = 0; i < 6; i++) {
    const code = makeCode();
    try {
      await codes.doc(code).create({ userId, createdAt: FieldValue.serverTimestamp() }); // fails if the code is taken
    } catch (err) {
      if (isAlreadyExists(err)) continue;
      throw err;
    }
    await ref.set({ referralCode: code }, { merge: true });
    return code;
  }
  throw new HttpError(500, "Couldn't create your referral link. Please try again.");
}

/* ---------- 2. a friend signs up through the link ---------- */

/**
 * Call once, when a brand-new account is created. Never throws for a bad code: a sign-up must not fail
 * because of a referral problem. The referral is stored under the FRIEND's id, so one friend can only
 * ever have one referrer, and the same friend can never be counted twice.
 */
export async function attachReferral(input: {
  referredId: string;
  referredEmail: string;
  code: string;
  ip: string;
}): Promise<"attached" | "held" | "ignored"> {
  const code = input.code.trim().toUpperCase();
  if (!CODE_RE.test(code)) return "ignored";

  const codeSnap = await codes.doc(code).get();
  if (!codeSnap.exists) return "ignored";
  const referrerId = String(codeSnap.get("userId"));

  // Self-referral: same account, or the same email written differently (dots, +tags).
  if (referrerId === input.referredId) return "ignored";
  const referrer = await users.doc(referrerId).get();
  if (!referrer.exists) return "ignored";
  if (normalizeEmail(String(referrer.get("email") ?? "")) === normalizeEmail(input.referredEmail)) return "ignored";

  // Too many sign-ups from one network for this referrer: keep them, but don't count them until reviewed.
  const ipHash = hashIp(input.ip);
  let status: "pending" | "review" = "pending";
  if (ipHash) {
    const same = await referrals.where("referrerId", "==", referrerId).where("ipHash", "==", ipHash).count().get();
    if (same.data().count >= SAME_NETWORK_LIMIT) status = "review";
  }

  try {
    await referrals.doc(input.referredId).create({
      referrerId,
      referredId: input.referredId,
      code,
      status,
      ipHash,
      createdAt: Timestamp.now(),
    });
  } catch (err) {
    if (isAlreadyExists(err)) return "ignored";
    throw err;
  }
  return status === "review" ? "held" : "attached";
}

/* ---------- 3. the friend creates and publishes a form ---------- */

/** The friend created a form in their own workspace. Only used to show progress. */
export async function recordFormCreated(userId: string, formId: string) {
  const ref = referrals.doc(userId);
  const snap = await ref.get();
  if (!snap.exists || snap.get("formCreatedAt")) return;
  const form = await forms.doc(formId).get();
  if (!form.exists || form.get("ownerId") !== userId) return;
  await ref.update({ formCreatedAt: Timestamp.now() });
}

/**
 * The friend published a form. Call this AFTER the publish has succeeded. It checks again, from the
 * database, that the form really is published and belongs to the friend's own workspace, so publishing
 * inside someone else's workspace (for example the referrer's team) never counts.
 * Only this makes a referral "successful". Registration alone never does.
 */
export async function recordFormPublished(userId: string, formId: string) {
  const ref = referrals.doc(userId);
  if (!(await ref.get()).exists) return; // not a referred person: nothing to do

  const form = await forms.doc(formId).get();
  if (!form.exists || form.get("status") !== "published" || form.get("ownerId") !== userId) return;

  const referrerId = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const now = Timestamp.now();
    const status = snap.get("status");

    if (status === "review") {
      // Held for review: remember the publish so an approval can count it later.
      if (!snap.get("publishedAt")) tx.update(ref, { publishedAt: now, formCreatedAt: snap.get("formCreatedAt") ?? now });
      return null;
    }
    if (status !== "pending") return null; // already counted (or rejected): never count twice

    tx.update(ref, {
      status: "successful",
      qualifiedAt: now,
      publishedAt: now,
      qualifyingFormId: formId,
      formCreatedAt: snap.get("formCreatedAt") ?? now,
    });
    return String(snap.get("referrerId"));
  });

  if (referrerId) await grantRewardIfEarned(referrerId);
}

/** For you (or an admin screen) to approve a referral that was held for review. */
export async function approveReferral(referredId: string) {
  const ref = referrals.doc(referredId);
  const referrerId = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("status") !== "review") return null;
    if (!snap.get("publishedAt")) {
      tx.update(ref, { status: "pending" });
      return null;
    }
    tx.update(ref, { status: "successful", qualifiedAt: Timestamp.now() });
    return String(snap.get("referrerId"));
  });
  if (referrerId) await grantRewardIfEarned(referrerId);
}

/* ---------- 4. enough successful referrals earns a reward ---------- */

async function successfulCount(referrerId: string) {
  const r = await referrals.where("referrerId", "==", referrerId).where("status", "==", "successful").count().get();
  return r.data().count;
}

/**
 * Creates reward number 1, 2, ... for every full group of REFERRALS_NEEDED. Reward ids are fixed
 * ("<person>_<number>") and created with create(), so running this twice, or two friends qualifying at
 * the same moment, can never produce the same reward twice.
 */
async function grantRewardIfEarned(referrerId: string) {
  const earned = Math.floor((await successfulCount(referrerId)) / REFERRALS_NEEDED);
  const target = ALLOW_MULTIPLE_REWARDS ? earned : Math.min(earned, 1);

  for (let n = 1; n <= target; n++) {
    try {
      await rewards.doc(`${referrerId}_${n}`).create({
        userId: referrerId,
        sequence: n,
        percent: DISCOUNT_PERCENT,
        status: "available",
        earnedAt: Timestamp.now(),
        expiresAt: REWARD_VALID_DAYS > 0 ? Timestamp.fromMillis(Date.now() + REWARD_VALID_DAYS * 86_400_000) : null,
      });
    } catch (err) {
      if (!isAlreadyExists(err)) throw err;
    }
  }
}

/* ---------- 5. using the reward at checkout (for the payment system to call) ---------- */

type RewardState = "none" | "available" | "reserved" | "redeemed" | "expired";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rewardState(d: { get: (f: string) => any }): RewardState {
  const status = d.get("status");
  if (status === "redeemed") return "redeemed";
  const expires = d.get("expiresAt") as Timestamp | null;
  if (expires && expires.toMillis() < Date.now()) return "expired";
  if (status === "reserved") {
    const at = (d.get("reservedAt") as Timestamp | null)?.toMillis() ?? 0;
    return Date.now() - at > RESERVATION_MINUTES * 60_000 ? "available" : "reserved"; // a stale checkout frees it
  }
  return status === "available" ? "available" : "none";
}

/**
 * Step 1 of a purchase: set the reward aside for this checkout and get the percent to take off.
 * Returns null when the person has no usable reward (or the plan is Free), so checkout charges full price.
 * Calling it again with the same checkoutRef returns the same reward. It can never be reserved twice.
 */
export async function reserveReward(userId: string, checkoutRef: string, planId: string) {
  if (!checkoutRef || !planId || planId === "free") return null;

  return adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(rewards.where("userId", "==", userId).limit(20));
    const docs = [...snap.docs].sort((a, b) => Number(a.get("sequence")) - Number(b.get("sequence")));

    const mine = docs.find((d) => d.get("status") === "reserved" && d.get("checkoutRef") === checkoutRef);
    if (mine) return { id: mine.id, percent: Number(mine.get("percent")) };

    const usable = docs.find((d) => rewardState(d) === "available");
    if (!usable) return null;

    tx.update(usable.ref, { status: "reserved", reservedAt: Timestamp.now(), checkoutRef, reservedPlan: planId });
    return { id: usable.id, percent: Number(usable.get("percent")) };
  });
}

/** Step 2a: the payment succeeded (call from the payment webhook). Safe to call again for the same checkout. */
export async function redeemReward(checkoutRef: string): Promise<boolean> {
  if (!checkoutRef) return false;
  const q = await rewards.where("checkoutRef", "==", checkoutRef).limit(1).get();
  if (q.empty) return false;
  const ref = q.docs[0].ref;

  return adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.get("status") === "redeemed") return true;
    if (snap.get("status") !== "reserved") return false;
    tx.update(ref, { status: "redeemed", redeemedAt: Timestamp.now(), redeemedPlan: snap.get("reservedPlan") ?? null });
    return true;
  });
}

/** Step 2b: the payment failed or was cancelled. The reward becomes available again. */
export async function releaseReward(checkoutRef: string): Promise<void> {
  if (!checkoutRef) return;
  const q = await rewards.where("checkoutRef", "==", checkoutRef).limit(1).get();
  if (q.empty) return;
  const ref = q.docs[0].ref;

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.get("status") !== "reserved") return; // already redeemed: leave it alone
    tx.update(ref, { status: "available", reservedAt: null, checkoutRef: null, reservedPlan: null });
  });
}

/* ---------- 6. what the dashboard shows ---------- */

export type ReferralFriend = {
  label: string;
  stage: "registered" | "form_created" | "published" | "review";
  joinedAt: string;
};

export type ReferralSummary = {
  code: string;
  link: string;
  target: number;
  discountPercent: number;
  allowMultiple: boolean;
  invited: number;
  successful: number;
  /** Signed up but not counted yet (includes those under review). */
  pending: number;
  underReview: number;
  /** 0 to target. */
  progress: number;
  reward: {
    state: RewardState;
    percent: number;
    earnedCount: number;
    earnedAt: string | null;
    redeemedAt: string | null;
    redeemedPlan: string | null;
    expiresAt: string | null;
  };
  friends: ReferralFriend[];
};

const iso = (t: unknown) => (t && typeof (t as Timestamp).toDate === "function" ? (t as Timestamp).toDate().toISOString() : null);

export async function getReferralSummary(userId: string): Promise<ReferralSummary> {
  const code = await ensureReferralCode(userId);

  const [refSnap, rewardSnap] = await Promise.all([
    referrals.where("referrerId", "==", userId).limit(500).get(),
    rewards.where("userId", "==", userId).limit(20).get(),
  ]);

  const docs = [...refSnap.docs].sort(
    (a, b) => ((b.get("createdAt") as Timestamp)?.toMillis() ?? 0) - ((a.get("createdAt") as Timestamp)?.toMillis() ?? 0),
  );
  const successful = docs.filter((d) => d.get("status") === "successful").length;
  const underReview = docs.filter((d) => d.get("status") === "review").length;
  const pending = docs.filter((d) => d.get("status") === "pending" || d.get("status") === "review").length;

  // Names of the most recent friends, masked so their email isn't exposed.
  const recent = docs.slice(0, 20);
  const people = recent.length ? await adminDb.getAll(...recent.map((d) => users.doc(String(d.get("referredId"))))) : [];
  const friends: ReferralFriend[] = recent.map((d, i) => {
    const p = people[i];
    const name = String(p?.get("name") ?? "").trim().split(/\s+/)[0];
    const status = d.get("status");
    return {
      label: name || maskEmail(String(p?.get("email") ?? "")),
      stage:
        status === "review" ? "review" : status === "successful" ? "published" : d.get("formCreatedAt") ? "form_created" : "registered",
      joinedAt: iso(d.get("createdAt")) ?? "",
    };
  });

  // The reward to show: one ready to use, else the latest used, else an expired one.
  const rs = [...rewardSnap.docs].sort((a, b) => Number(a.get("sequence")) - Number(b.get("sequence")));
  const states = rs.map((d) => ({ d, state: rewardState(d) }));
  const current =
    states.find((x) => x.state === "available" || x.state === "reserved") ??
    [...states].reverse().find((x) => x.state === "redeemed") ??
    [...states].reverse().find((x) => x.state === "expired");

  return {
    code,
    link: `${appUrl()}/signup?ref=${code}`,
    target: REFERRALS_NEEDED,
    discountPercent: DISCOUNT_PERCENT,
    allowMultiple: ALLOW_MULTIPLE_REWARDS,
    invited: docs.length,
    successful,
    pending,
    underReview,
    progress: ALLOW_MULTIPLE_REWARDS ? successful % REFERRALS_NEEDED : Math.min(successful, REFERRALS_NEEDED),
    reward: {
      state: current?.state ?? "none",
      percent: current && current.state !== "expired" ? Number(current.d.get("percent")) : 0,
      earnedCount: rs.length,
      earnedAt: current ? iso(current.d.get("earnedAt")) : null,
      redeemedAt: current ? iso(current.d.get("redeemedAt")) : null,
      redeemedPlan: current ? ((current.d.get("redeemedPlan") as string | null) ?? null) : null,
      expiresAt: current ? iso(current.d.get("expiresAt")) : null,
    },
    friends,
  };
}