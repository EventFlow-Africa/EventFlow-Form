import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";

/**
 * Small fixed-window rate limiter that uses Firestore, so it needs no extra service.
 * Documents live in `rate_limits/{sha256(key)}`. Raw IP addresses are never stored.
 *
 * Optional clean-up: in the Firebase console, add a TTL policy on collection `rate_limits`,
 * field `expiresAt`, so old counters are deleted automatically.
 */
const col = adminDb.collection("rate_limits");

/** Best guess at the visitor's IP. Assumes a host (such as Vercel) that sets these headers itself. */
export function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

type Result = { ok: true } | { ok: false; retryAfter: number };

async function hit(key: string, limit: number, windowSec: number): Promise<Result> {
  const ref = col.doc(createHash("sha256").update(key).digest("hex"));
  const now = Date.now();

  return adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const start = snap.exists ? Number(snap.get("windowStart") ?? 0) : 0;
    const count = snap.exists ? Number(snap.get("count") ?? 0) : 0;

    // New visitor, or the old window has ended: start a fresh one.
    if (!snap.exists || now - start >= windowSec * 1000) {
      tx.set(ref, {
        windowStart: now,
        count: 1,
        expiresAt: Timestamp.fromMillis(now + windowSec * 1000 + 60 * 60 * 1000),
      });
      return { ok: true } as const;
    }

    if (count >= limit) {
      return { ok: false, retryAfter: Math.max(1, Math.ceil((start + windowSec * 1000 - now) / 1000)) } as const;
    }

    tx.update(ref, { count: count + 1 });
    return { ok: true } as const;
  });
}

/**
 * Limits for the public "submit a response" route.
 *  - per visitor per form: 10 submissions in 10 minutes
 *  - per visitor across all forms: 30 submissions in 10 minutes
 * These are deliberately generous: many people on mobile networks share one IP address, and an
 * event sign-up page can get a burst of real visitors at once.
 *
 * Returns 0 when the request may go ahead, or the number of seconds to wait.
 * If the limiter itself fails (for example Firestore is briefly unavailable) it lets the
 * request through, because blocking real registrations is worse than missing one spam message.
 */
export async function checkSubmitLimits(request: Request, slug: string): Promise<number> {
  const ip = clientIp(request);
  if (ip === "unknown") return 0; // can't tell visitors apart, so don't punish everyone together

  try {
    const perForm = await hit(`submit:form:${slug}:${ip}`, 10, 600);
    if (!perForm.ok) return perForm.retryAfter;

    const overall = await hit(`submit:all:${ip}`, 30, 600);
    if (!overall.ok) return overall.retryAfter;

    return 0;
  } catch (err) {
    console.error("[rate-limit] check failed, allowing request:", err);
    return 0;
  }
}

/**
 * Importing a form from a link makes our server open another website for the person,
 * so cap it: 10 link imports per person in 10 minutes.
 * Returns 0 when allowed, or the number of seconds to wait. Fails open like checkSubmitLimits.
 */
export async function checkLinkImportLimit(userId: string): Promise<number> {
  try {
    const r = await hit(`import-link:${userId}`, 10, 600);
    return r.ok ? 0 : r.retryAfter;
  } catch (err) {
    console.error("[rate-limit] link import check failed, allowing request:", err);
    return 0;
  }
}

/**
 * Stops someone using a public form to flood a stranger's inbox: at most 5 automatic emails
 * (confirmations and follow-ups) to the same address per hour, across all forms.
 * The response itself is still saved; only the extra emails are skipped.
 * Returns true when emailing this address is allowed. Fails open like the other checks.
 */
export async function allowEmailTo(email: string, scope = "form-email"): Promise<boolean> {
  const address = email.trim().toLowerCase();
  if (!address) return true;
  try {
    return (await hit(`${scope}:${address}`, 5, 3600)).ok;
  } catch (err) {
    console.error("[rate-limit] email check failed, allowing:", err);
    return true;
  }
}

/**
 * Gives back one use of a limit. For when the action the limit guards did NOT happen (for example the email
 * couldn't be sent), so a failed attempt doesn't make the person wait or use up their daily allowance.
 */
export async function rateLimitRefund(scope: string, key: string): Promise<void> {
  try {
    const ref = col.doc(createHash("sha256").update(`${scope}:${key}`).digest("hex"));
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const count = Number(snap.get("count") ?? 0);
      if (count <= 1) tx.delete(ref);
      else tx.update(ref, { count: count - 1 });
    });
  } catch (err) {
    console.error("[rate-limit] refund failed:", err);
  }
}

/**
 * Allows `max` actions per `windowSeconds` for (scope, key), for example ("verify-daily", userId, 5, 86400).
 * Throws an HttpError(429) with a message safe to show people when the limit is passed.
 * Unlike the checks above, this does NOT fail open: if the limiter can't run, the action is refused,
 * because it guards things that send email.
 */
export async function rateLimit(
  scope: string,
  key: string,
  max: number,
  windowSeconds: number,
  message = "Too many attempts. Please wait a while and try again.",
): Promise<void> {
  const result = await hit(`${scope}:${key}`, max, windowSeconds);
  if (!result.ok) {
    // Loaded only when needed, so this file and forms-store never import each other at start-up.
    const { HttpError } = await import("./forms-store");
    throw new HttpError(429, message);
  }
}