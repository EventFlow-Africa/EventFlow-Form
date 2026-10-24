import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/**
 * Called by /api/cron/emails after each successful run. Shown on the admin System page.
 * `result` is whatever processDueEmails returned: we only read numeric `sent` and `failed` from it.
 */
export async function recordCronRun(result: unknown) {
  const r = (result && typeof result === "object" ? result : {}) as Record<string, unknown>;
  await adminDb
    .collection("platform_status")
    .doc("cron")
    .set({ lastRunAt: FieldValue.serverTimestamp(), sent: num(r.sent), failed: num(r.failed) });
}