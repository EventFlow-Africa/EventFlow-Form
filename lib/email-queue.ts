import { createHash, randomBytes } from "node:crypto";
import { FieldValue, Timestamp, type DocumentData, type DocumentReference } from "firebase-admin/firestore";
import { getSequence } from "./automations-store";
import { EmailError, isEmailConfigured, sendEmail } from "./email";
import { TEMPLATES } from "./email-templates";
import { adminDb } from "./firebase-admin";
import { answerText, type Answers, type FormDoc } from "./form-types";
import { renderTokens } from "./email-tokens";
import { downloadHref, fileLabel, isStoredFile, phoneHref, splitLinks } from "./linkify";
import { capabilitiesFor, hasAutomations } from "./plans";
import { getUserProfile } from "./user-profile";

const queue = adminDb.collection("email_queue");
const HOUR = 3_600_000;
const MINUTE = 60_000;

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const suppressionId = (workspaceId: string, email: string) =>
  createHash("sha256").update(`${workspaceId}:${email}`).digest("hex");
const isSuppressed = async (workspaceId: string, email: string) =>
  (await adminDb.collection("email_suppressions").doc(suppressionId(workspaceId, email)).get()).exists;

/* ---------- writing the email ---------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** {{name}} becomes the first name, {{form}} the form's title. */
const render = (text: string, v: { name: string; form: string }) =>
  text
    .replace(/\{\{\s*name\s*\}\}/gi, v.name.split(/\s+/)[0] || "there")
    .replace(/\{\{\s*form\s*\}\}/gi, v.form);

/**
 * Written to look like an ordinary typed email, not a newsletter: no colours, no boxes, no big footer.
 * Mail that looks personal is far more likely to reach the Primary tab instead of Promotions.
 */
function build(body: string, formTitle: string, pageUrl: string) {
  const text = `${body}\n\n--\nYou received this email because you submitted "${formTitle}". Unsubscribe: ${pageUrl}`;
  const paragraphs = esc(body)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  const html =
    `<div>${paragraphs}` +
    `<p style="margin:22px 0 0;font-size:12px;color:#777">You received this email because you submitted &ldquo;${esc(formTitle)}&rdquo;. ` +
    `<a href="${pageUrl}" style="color:#777">Unsubscribe</a></p></div>`;
  return { text, html };
}

/* ---------- queueing ---------- */

/** Called after a response is saved. Never throws into the submission. */
export async function enqueueEmailsForResponse(input: {
  workspaceId: string;
  form: FormDoc;
  responseId: string;
  answers: Answers;
}) {
  if (!isEmailConfigured()) return;
  const { workspaceId, form, responseId, answers } = input;

  // Who to email: the first Email question, if it was answered.
  const emailField = form.fields.find((f) => f.type === "email");
  const raw = emailField ? answers[emailField.id] : undefined;
  const to = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return;

  const owner = await getUserProfile(workspaceId);
  const planId = owner?.plan ?? "free";
  const sequence = hasAutomations(planId) ? await getSequence(workspaceId, form.id) : null;
  const sequenceOn = !!sequence?.active;
  const formConfirmation = capabilitiesFor(planId).confirmationEmail && form.confirmationEmail.enabled;
  if (!sequenceOn && !formConfirmation) return;
  if (await isSuppressed(workspaceId, to)) return;

  const nameField =
    form.fields.find((f) => f.type === "name") ?? form.fields.find((f) => f.type === "text" && /name/i.test(f.label));
  const name = nameField ? answerText(nameField, answers) : "";

  // People see the form owner as the sender: the name chosen for this form, otherwise the owner's own name.
  const fromName = (form.confirmationEmail.fromName ?? "").trim() || owner?.name?.trim() || "";
  // Personal details ({{first_name}}, {{Phone number}} ...) are filled in now, while we have this person's answers.
  const fill = (text: string) =>
    renderTokens(text, { fields: form.fields, answers, formTitle: form.title || "your form" });

  const token = randomBytes(18).toString("base64url");
  // Emails from the sequence use the sequence's own sender name, otherwise the form's.
  const seqFrom = sequence?.fromName?.trim() || fromName;
  const now = Date.now();
  const base = {
    workspaceId,
    formId: form.id,
    formTitle: form.title || "your form",
    responseId,
    to,
    name,
    replyTo: owner?.email ?? "",
    fromName,
    unsubscribeToken: token,
    attempts: 0,
  };

  const jobs: Array<Record<string, unknown> & { sendAt: number }> = [];
  if (formConfirmation) {
    jobs.push({ ...base, kind: "form-confirmation", subject: fill(form.confirmationEmail.subject), body: fill(form.confirmationEmail.message), sendAt: now });
  }
  if (sequenceOn && sequence) {
    let at = now;
    for (const step of sequence.steps) {
      // The confirmation email is the form's own setting. A sequence is only the emails that follow it.
      if (step.kind === "confirmation") continue;
      at += (step.waitHours ?? 24) * HOUR; // waits add up: each follow-up waits after the one before
      jobs.push({ ...base, fromName: seqFrom, kind: "follow-up", subject: fill(step.subject), body: fill(step.body), sendAt: at });
    }
  }
  if (!jobs.length) return;

  const batch = adminDb.batch();
  batch.set(adminDb.collection("email_unsub").doc(token), { workspaceId, email: to, createdAt: FieldValue.serverTimestamp() });
  for (const j of jobs) {
    batch.set(queue.doc(), {
      ...j,
      sendAt: Timestamp.fromMillis(j.sendAt),
      lockedUntil: Timestamp.fromMillis(0),
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
}

/** One answer as HTML, with links, emails, phone numbers and uploaded files made clickable. */
function answerHtml(type: string, value: string): string {
  const a = 'style="color:#14246b;font-weight:600"';
  if (isStoredFile(value)) {
    return `${esc(fileLabel(value))} &nbsp;<a ${a} href="${esc(value)}">Open</a> &middot; <a ${a} href="${esc(downloadHref(value))}">Download</a>`;
  }
  if (type === "tel" && phoneHref(value)) return `<a ${a} href="${esc(phoneHref(value))}">${esc(value)}</a>`;
  return splitLinks(value)
    .map((p) => (p.type === "text" ? esc(p.text).replace(/\n/g, "<br>") : `<a ${a} href="${esc(p.href)}">${esc(p.text)}</a>`))
    .join("");
}

/** Emails the form's owner (or the people they chose) when someone submits. Off unless the owner switched it on. */
export async function enqueueOwnerNotification(input: { workspaceId: string; form: FormDoc; responseId: string; answers: Answers }) {
  if (!isEmailConfigured()) return;
  const { workspaceId, form, responseId, answers } = input;
  const n = form.notifications;
  if (!n?.enabled || !n.emails?.length) return;

  const answered = form.fields
    .filter((f) => f.type !== "heading")
    .flatMap((f) => {
      const v = answerText(f, answers);
      return v ? [{ label: f.label || "Question", type: f.type, v }] : [];
    });
  const lines = answered.map((x) => `${x.label}: ${x.v}`);
  const responsesUrl = `${appUrl()}/dashboard/forms/${form.id}?tab=responses`;
  const bodyHtml =
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#0b1437">` +
    `<p style="margin:0 0 16px">Someone just filled in &ldquo;${esc(form.title || "your form")}&rdquo;.</p>` +
    (answered.length
      ? answered
          .map((x) => `<p style="margin:0 0 12px"><span style="color:#5b6478;font-size:13px">${esc(x.label)}</span><br>${answerHtml(x.type, x.v)}</p>`)
          .join("")
      : "<p>(They left every question empty.)</p>") +
    `<p style="margin:24px 0 0"><a href="${esc(responsesUrl)}" style="display:inline-block;background:#14246b;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600">See all responses</a></p></div>`;
  const title = form.title || "your form";
  const body = [
    `Someone just filled in "${title}".`,
    "",
    ...(lines.length ? lines : ["(They left every question empty.)"]),
    "",
    `See all responses: ${responsesUrl}`,
  ]
    .join("\n")
    .slice(0, 9000);

  // Replies go to our own support mailbox (never to a stranger's typed-in address).
  const replyTo = process.env.SUPPORT_EMAIL?.trim() || "hello@eventflowafrica.com";

  // ONE email addressed to everyone the owner listed, so no one can be skipped.
  const recipients = [...new Set(n.emails.map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, 5);
  if (!recipients.length) return;
  {
    await queue.doc().set({
      workspaceId,
      formId: form.id,
      formTitle: title,
      responseId,
      to: recipients.join(", "),
      recipients,
      subject: `New response: ${title}`.slice(0, 200),
      body,
      bodyHtml: bodyHtml.slice(0, 30000),
      replyTo,
      kind: "owner-notice",
      attempts: 0,
      sendAt: Timestamp.now(),
      lockedUntil: Timestamp.fromMillis(0),
      createdAt: FieldValue.serverTimestamp(),
    });
  }
}

/* ---------- sending ---------- */

async function log(job: DocumentData, status: "sent" | "failed" | "cancelled", error = "") {
  await adminDb
    .collection("email_log")
    .add({
      workspaceId: job.workspaceId,
      formId: job.formId,
      to: job.to,
      subject: job.subject,
      kind: job.kind,
      status,
      error,
      at: FieldValue.serverTimestamp(),
    })
    .catch(() => {});
}

/** Account emails (verification, welcome and so on) that failed once and are waiting for a retry. */
async function sendQueuedAccountEmail(ref: DocumentReference, id: string, job: DocumentData): Promise<"sent" | "failed" | "retry"> {
  const render = (TEMPLATES as Record<string, ((d: never) => { subject: string; text: string; html: string }) | undefined>)[String(job.template)];
  const done = (status: "sent" | "failed", error = "") =>
    adminDb
      .collection("email_log")
      .add({ kind: job.kind, template: String(job.template), to: job.to, status, error, at: FieldValue.serverTimestamp() })
      .catch(() => {});

  if (!render) {
    await ref.delete();
    await done("failed", "Unknown template");
    return "failed";
  }
  try {
    const { subject, text, html } = render(job.data as never);
    await sendEmail({ to: job.to, subject, text, html, replyTo: job.replyTo || undefined, idempotencyKey: id });
    await ref.delete();
    await done("sent");
    return "sent";
  } catch (err) {
    const attempts = Number(job.attempts ?? 0) + 1;
    const permanent = err instanceof EmailError && err.permanent;
    const message = err instanceof Error ? err.message.slice(0, 300) : "Unknown error";
    if (permanent || attempts >= 3) {
      await ref.delete();
      await done("failed", message);
      return "failed";
    }
    await ref.update({
      attempts,
      sendAt: Timestamp.fromMillis(Date.now() + attempts * 15 * MINUTE),
      lockedUntil: Timestamp.fromMillis(0),
    });
    return "retry";
  }
}

/** Takes a job for 5 minutes, so two runs can't send the same email. */
async function claim(ref: DocumentReference): Promise<DocumentData | null> {
  return adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const locked = snap.get("lockedUntil") as Timestamp | undefined;
    if (locked && locked.toMillis() > Date.now()) return null;
    tx.update(ref, { lockedUntil: Timestamp.fromMillis(Date.now() + 5 * MINUTE) });
    return snap.data() ?? null;
  });
}

/** Sends the emails that are due. Safe to call often: from a scheduler, and right after a submission. */
export async function processDueEmails(limit = 20) {
  if (!isEmailConfigured()) return { sent: 0, failed: 0 };

  const due = await queue.where("sendAt", "<=", Timestamp.now()).orderBy("sendAt").limit(limit).get();
  let sent = 0;
  let failed = 0;

  for (const d of due.docs) {
    const job = await claim(d.ref);
    if (!job) continue;

    // Account emails (kind "tx:...") have no unsubscribe link and ignore the form-respondent suppression list.
    if (typeof job.kind === "string" && job.kind.startsWith("tx:")) {
      const outcome = await sendQueuedAccountEmail(d.ref, d.id, job);
      if (outcome === "sent") sent++;
      else if (outcome === "failed") failed++;
      await new Promise((r) => setTimeout(r, 150)); // stay well inside the email provider's request limit
      continue;
    }

    // "Someone submitted your form" emails go to the owner, so there is no unsubscribe list or sequence to check.
    const notice = job.kind === "owner-notice";

    if (!notice && (await isSuppressed(job.workspaceId, job.to))) {
      await d.ref.delete();
      await log(job, "cancelled", "Unsubscribed");
      continue;
    }
    if (job.kind === "follow-up" || job.kind === "sequence-confirmation") {
      const owner = await getUserProfile(job.workspaceId);
      const seq = hasAutomations(owner?.plan ?? "free") ? await getSequence(job.workspaceId, String(job.formId ?? "")) : null;
      if (!seq?.active) {
        await d.ref.delete();
        await log(job, "cancelled", "Sequence is paused");
        continue;
      }
    }

    const vars = { name: String(job.name ?? ""), form: String(job.formTitle ?? "") };
    const subject = notice
      ? String(job.subject).replace(/[\r\n]+/g, " ").slice(0, 200)
      : render(String(job.subject), vars).replace(/[\r\n]+/g, " ").slice(0, 200);
    const pageUrl = `${appUrl()}/unsubscribe/${job.unsubscribeToken}`;
    const { text, html } = notice
      ? {
          text: String(job.body),
          html:
            typeof job.bodyHtml === "string" && job.bodyHtml
              ? job.bodyHtml
              : `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#0b1437">${esc(String(job.body)).replace(/\n/g, "<br>")}</div>`,
        }
      : build(render(String(job.body), vars), vars.form, pageUrl);

    try {
      await sendEmail({
        to: notice && Array.isArray(job.recipients) && job.recipients.length ? (job.recipients as string[]) : job.to,
        subject,
        text,
        html,
        replyTo: job.replyTo || undefined,
        fromName: notice ? "EventFlow Forms" : job.fromName || undefined,
        ...(notice ? {} : { unsubscribeUrl: `${appUrl()}/api/unsubscribe/${job.unsubscribeToken}` }),
        idempotencyKey: d.id,
      });
      await d.ref.delete();
      await log(job, "sent");
      sent++;
    } catch (err) {
      const attempts = Number(job.attempts ?? 0) + 1;
      const permanent = err instanceof EmailError && err.permanent;
      const message = err instanceof Error ? err.message.slice(0, 300) : "Unknown error";
      if (permanent || attempts >= 3) {
        await d.ref.delete();
        await log(job, "failed", message);
        failed++;
      } else {
        // Try again later: 15 minutes, then 30.
        await d.ref.update({
          attempts,
          sendAt: Timestamp.fromMillis(Date.now() + attempts * (notice ? 2 : 15) * MINUTE),
          lockedUntil: Timestamp.fromMillis(0),
        });
      }
    }
    await new Promise((r) => setTimeout(r, 400)); // space the emails out so the email provider never rate-limits us
  }
  return { sent, failed };
}

/* ---------- unsubscribing ---------- */

export async function unsubscribeByToken(token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return false;
  const snap = await adminDb.collection("email_unsub").doc(token).get();
  if (!snap.exists) return false;

  const workspaceId = String(snap.get("workspaceId"));
  const email = String(snap.get("email"));

  await adminDb
    .collection("email_suppressions")
    .doc(suppressionId(workspaceId, email))
    .set({ workspaceId, createdAt: FieldValue.serverTimestamp() });

  const pending = await queue.where("workspaceId", "==", workspaceId).where("to", "==", email).get();
  const batch = adminDb.batch();
  pending.docs.forEach((p) => batch.delete(p.ref));
  await batch.commit();
  return true;
}