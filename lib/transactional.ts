/*
  The one place account emails are sent from.
  Place at: lib/transactional.ts
  Usage:  await sendTransactional({ template: "welcome", to: email, data: { name }, dedupeKey: "welcome:" + uid });
*/

import { createHash } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { EmailError, isEmailConfigured, sendEmail } from "./email";
import { TEMPLATES, type TemplateData } from "./email-templates";
import { adminDb } from "./firebase-admin";

type Name = keyof TemplateData;

/** Emails that carry a secret link. They are never kept in the retry queue: the person can ask for a new one. */
const NEVER_QUEUE = new Set<Name>(["verifyEmail", "passwordReset"]);

const sentMarker = (key: string) => adminDb.collection("email_sent").doc(createHash("sha256").update(key).digest("hex"));

/** Marks a key as used. Returns false if it already was (so this email would be a duplicate). */
async function markOnce(key: string) {
  try {
    await sentMarker(key).create({ at: FieldValue.serverTimestamp() });
    return true;
  } catch (err) {
    if ((err as { code?: number }).code === 6 || /already exists/i.test(String((err as Error)?.message))) return false;
    throw err;
  }
}

/** The log keeps what was sent and when. Never the message, never a link. */
async function logTx(template: string, to: string, status: "sent" | "failed" | "queued", error = "") {
  await adminDb
    .collection("email_log")
    .add({ kind: `tx:${template}`, template, to, status, error: error.slice(0, 300), at: FieldValue.serverTimestamp() })
    .catch(() => {});
}

export type SendResult = "sent" | "queued" | "failed" | "skipped";

export async function sendTransactional<T extends Name>(input: {
  template: T;
  to: string;
  data: TemplateData[T];
  /** Same key = sent only once, ever. Leave out for emails that may be sent again (like "resend"). */
  dedupeKey?: string;
  replyTo?: string;
}): Promise<SendResult> {
  if (!isEmailConfigured()) {
    console.warn("[email] not configured, skipping:", input.template);
    return "skipped";
  }
  if (input.dedupeKey && !(await markOnce(input.dedupeKey))) return "skipped";

  const { subject, text, html } = TEMPLATES[input.template](input.data);
  const replyTo = input.replyTo ?? process.env.SUPPORT_EMAIL ?? undefined;

  try {
    await sendEmail({ to: input.to, subject, text, html, replyTo, idempotencyKey: input.dedupeKey });
    await logTx(input.template, input.to, "sent");
    return "sent";
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const permanent = err instanceof EmailError && err.permanent;
    console.error("[email] send failed:", input.template, message);

    if (permanent || NEVER_QUEUE.has(input.template)) {
      // Let a later attempt send it (the marker only exists to stop duplicates of emails that DID go out).
      if (input.dedupeKey) await sentMarker(input.dedupeKey).delete().catch(() => {});
      await logTx(input.template, input.to, "failed", message);
      return "failed";
    }

    // A temporary problem: the email scheduler retries it (15 minutes, then 30).
    await adminDb
      .collection("email_queue")
      .add({
        category: "transactional",
        kind: `tx:${input.template}`,
        template: input.template,
        data: input.data,
        to: input.to,
        replyTo: replyTo ?? "",
        attempts: 1,
        sendAt: Timestamp.fromMillis(Date.now() + 15 * 60_000),
        lockedUntil: Timestamp.fromMillis(0),
        createdAt: FieldValue.serverTimestamp(),
      })
      .catch((e) => console.error("[email] couldn't queue:", e));
    await logTx(input.template, input.to, "queued", message);
    return "queued";
  }
}