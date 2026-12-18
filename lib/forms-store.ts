import { createHash } from "node:crypto";
import { AggregateField, FieldValue, type DocumentData, type DocumentReference, type Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import {
  DEFAULT_CONFIRMATION_EMAIL,
  OTHER_VALUE,
  acceptsOther,
  answerText,
  availabilityState,
  blankForm,
  isComposite,
  otherKey,
  partKey,
  pruneHidden,
  validateAnswers,
  validateForPublish,
  type Answers,
  type FormDoc,
  type FormField,
  type FormResponse,
  type MediaKind,
} from "./form-types";
import { geoAnswersValid } from "./geo";
import { allowEmailTo } from "./rate-limit";
import { ALL_CAPABILITIES, sanitizeFormInput } from "./form-validate";
import { after, connection } from "next/server";
import { capabilitiesFor, getPlan } from "./plans";
import { getUserProfile } from "./user-profile";
import { getPlatformSettings } from "./platform-settings";
import type { Contact, FormListItem } from "./workspace-data";

const formsCol = adminDb.collection("forms");

export class FormLimitError extends Error {}
/** An error with a message that's safe to show people, and the HTTP status to send. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/* ---------- small helpers ---------- */

export const isFormId = (id: string) => /^[A-Za-z0-9]{10,40}$/.test(id);

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const publicUrlFor = (slug: string) => `${appUrl()}/f/${slug}`;

const iso = (v: unknown) =>
  v && typeof (v as Timestamp).toDate === "function" ? (v as Timestamp).toDate().toISOString() : new Date().toISOString();

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "form";

async function uniqueSlug(title: string) {
  for (let i = 0; i < 4; i++) {
    const slug = `${slugify(title)}-${crypto.randomUUID().slice(0, 6)}`;
    const taken = await formsCol.where("slug", "==", slug).limit(1).get();
    if (taken.empty) return slug;
  }
  return `${slugify(title)}-${crypto.randomUUID().slice(0, 12)}`;
}

/* ---------- converting stored data ---------- */

/** The full form, ready for the editor (used when we connect the editor next). */
/** The full form, ready for the editor. Only known fields are copied, so nothing odd reaches the browser. */
export function toFormDoc(id: string, d: DocumentData): FormDoc {
  const base = blankForm({ id });
  const clean = sanitizeFormInput(d, ALL_CAPABILITIES);
  const slug = typeof d.slug === "string" && d.slug ? d.slug : base.slug;
  return {
    ...base,
    ...clean,
    id,
    status: d.status === "published" ? "published" : "draft",
    slug,
    publicUrl: publicUrlFor(slug),
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

function toListItem(id: string, d: DocumentData): FormListItem {
  const published = d.status === "published";
  return {
    id,
    title: String(d.title || "Untitled form"),
    category: String(d.purpose || "General"),
    status: published ? "published" : "draft",
    responses: Number(d.responseCount ?? 0),
    updatedAt: iso(d.updatedAt),
    publicUrl: published && typeof d.slug === "string" ? publicUrlFor(d.slug) : undefined,
  };
}

/* ---------- reading ---------- */

/** Newest first. Sorted here so no Firestore index is needed. */
export async function listFormItems(uid: string): Promise<FormListItem[]> {
  const snap = await formsCol.where("ownerId", "==", uid).limit(500).get();
  return snap.docs.map((doc) => toListItem(doc.id, doc.data())).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** The form's document if it exists AND belongs to this person, otherwise null. */
export async function getOwnedForm(uid: string, id: string) {
  if (!isFormId(id)) return null;
  const snap = await formsCol.doc(id).get();
  if (!snap.exists || snap.get("ownerId") !== uid) return null;
  return snap;
}

/* ---------- plan limit ---------- */

async function assertUnderLimit(uid: string) {
  const profile = await getUserProfile(uid);
  const plan = getPlan(profile?.plan ?? "free") ?? getPlan("free")!;
  const used = (await formsCol.where("ownerId", "==", uid).count().get()).data().count;
  // Every plan can make unlimited forms. This is only a safety ceiling; what each plan limits is monthly submissions.
  if (used >= plan.limits.forms) {
    throw new FormLimitError(`You've reached the limit of ${plan.limits.forms} forms. Delete a form you no longer need to add more.`);
  }
}

/* ---------- writing ---------- */

export async function createForm(uid: string, init: Partial<FormDoc> = {}): Promise<string> {
  await assertUnderLimit(uid);
  const ref = formsCol.doc();
  const base = blankForm({ ...init, id: ref.id });
  const slug = await uniqueSlug(base.title);
  const { id: _id, publicUrl: _url, createdAt: _c, updatedAt: _u, ...data } = base;

  await ref.set({
    ...data,
    slug,
    status: "draft",
    ownerId: uid,
    responseCount: 0,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function duplicateOwnedForm(uid: string, id: string): Promise<FormListItem | null> {
  const source = await getOwnedForm(uid, id);
  if (!source) return null;
  await assertUnderLimit(uid);

  const { createdAt: _c, updatedAt: _u, slug: _s, status: _st, responseCount: _r, ownerId: _o, ...rest } = source.data() ?? {};
  const title = `${String(rest.title || "Untitled form")} (copy)`.slice(0, 120);
  const ref = formsCol.doc();

  await ref.set({
    ...rest,
    title,
    slug: await uniqueSlug(title),
    status: "draft",
    ownerId: uid,
    responseCount: 0,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  const saved = await ref.get();
  return toListItem(ref.id, saved.data() ?? {});
}

/** Deletes the form and everything stored under it (responses). */
export async function deleteOwnedForm(uid: string, id: string): Promise<boolean> {
  const snap = await getOwnedForm(uid, id);
  if (!snap) return false;
  await (await import("./uploads")).deleteFormUploads(snap.id).catch((err) => console.error("[uploads] couldn't delete files:", err));
  await adminDb.recursiveDelete(snap.ref);
  await adminDb.collection("automations").doc(`${uid}_${id}`).delete().catch(() => {}); // its email sequence
  return true;
}

/* ---------- the editor ---------- */

export async function getFormForEditor(uid: string, id: string) {
  const snap = await getOwnedForm(uid, id);
  if (!snap) return null;

  const form = toFormDoc(snap.id, snap.data() ?? {});
  const rs = await snap.ref.collection("responses").orderBy("submittedAt", "desc").limit(500).get();
  const responses: FormResponse[] = rs.docs.map((r) => ({
    id: r.id,
    submittedAt: iso(r.get("submittedAt")),
    answers: (r.get("answers") ?? {}) as Answers,
  }));
  return { form, responses };
}

export async function publishOwnedForm(uid: string, id: string): Promise<{ publicUrl: string }> {
  const snap = await getOwnedForm(uid, id);
  if (!snap) throw new HttpError(404, "That form wasn't found.");

  const form = toFormDoc(snap.id, snap.data() ?? {});
  const problems = validateForPublish(form);
  if (problems.length) throw new HttpError(400, `Fix these before publishing: ${problems.join(" ")}`);

  await snap.ref.update({ status: "published", publishedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  return { publicUrl: form.publicUrl };
}

export async function unpublishOwnedForm(uid: string, id: string) {
  const snap = await getOwnedForm(uid, id);
  if (!snap) throw new HttpError(404, "That form wasn't found.");
  await snap.ref.update({ status: "draft", updatedAt: FieldValue.serverTimestamp() });
}

export async function setFormSlug(uid: string, id: string, slug: string) {
  const snap = await getOwnedForm(uid, id);
  if (!snap) throw new HttpError(404, "That form wasn't found.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 60) {
    throw new HttpError(400, "Use 3–60 letters, numbers and single hyphens.");
  }
  const clash = await formsCol.where("slug", "==", slug).limit(2).get();
  if (clash.docs.some((d) => d.id !== id)) throw new HttpError(409, "That link is already taken. Try another.");

  await snap.ref.update({ slug, updatedAt: FieldValue.serverTimestamp() });
  return { slug, publicUrl: publicUrlFor(slug) };
}

export async function deleteOwnedResponses(uid: string, id: string) {
  const snap = await getOwnedForm(uid, id);
  if (!snap) throw new HttpError(404, "That form wasn't found.");
  await (await import("./uploads")).deleteFormUploads(snap.id).catch((err) => console.error("[uploads] couldn't delete files:", err));
  await adminDb.recursiveDelete(snap.ref.collection("responses"));
  await adminDb.recursiveDelete(snap.ref.collection("submitters")); // so people can respond again after a reset
  await snap.ref.update({ responseCount: 0 });
}

/* ---------- the public form ---------- */

async function findBySlug(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return null;
  const q = await formsCol.where("slug", "==", slug).limit(1).get();
  return q.empty ? null : q.docs[0];
}

/** What anyone with the link can see. Owner details and the confirmation-email draft are never included. */
export async function getPublicForm(slug: string) {
  await connection(); // always read at request time
  const snap = await findBySlug(slug);
  if (!snap) return null;

  const ownerId = String(snap.get("ownerId") ?? "");
  const profile = ownerId ? await getUserProfile(ownerId) : null;
  const form = toFormDoc(snap.id, snap.data() ?? {});

  return {
    form: { ...form, confirmationEmail: { ...DEFAULT_CONFIRMATION_EMAIL } },
    branding: capabilitiesFor(profile?.plan ?? "free").branding,
  };
}

/** Keep only answers to real questions, as trimmed text of a sensible size. */
function cleanAnswers(fields: FormField[], raw: Record<string, unknown>): Answers {
  const out: Answers = {};
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  for (const f of fields) {
    if (f.type === "heading") continue;

    if (isComposite(f.type)) {
      for (const p of f.parts) {
        const v = text(raw[partKey(f.id, p)], 150);
        if (v) out[partKey(f.id, p)] = v;
      }
      continue;
    }

    const v = raw[f.id];
    if (Array.isArray(v)) {
      out[f.id] = v.filter((x): x is string => typeof x === "string").slice(0, 50).map((x) => x.slice(0, 500));
    } else if (typeof v === "string") {
      out[f.id] = v.trim().slice(0, f.type === "textarea" ? 5000 : 1000);
    }

    // The text typed next to an "Other" choice. Kept only when that choice was actually picked.
    if (acceptsOther(f)) {
      const picked = out[f.id];
      const usedOther = Array.isArray(picked) ? picked.includes(OTHER_VALUE) : picked === OTHER_VALUE;
      const typed = usedOther ? text(raw[otherKey(f.id)], 300) : "";
      if (typed) out[otherKey(f.id)] = typed;
    }
  }
  return out;
}

export async function saveResponse(slug: string, rawAnswers: unknown): Promise<void> {
  // An admin can pause all public submissions from Admin > Settings.
  if (!(await getPlatformSettings()).publicSubmissionsOpen) {
    throw new HttpError(503, "This form isn't accepting responses right now.");
  }
  const snap = await findBySlug(slug);
  if (!snap) throw new HttpError(404, "This form doesn't exist.");

  const form = toFormDoc(snap.id, snap.data() ?? {});
  if (form.status !== "published") throw new HttpError(403, form.closedMessage);
  // The owner's open period: before it starts or after it ends, nothing is accepted.
  const openState = availabilityState(form.availability);
  if (openState === "not_yet") throw new HttpError(403, "This form isn't open yet.");
  if (openState === "closed") throw new HttpError(403, form.closedMessage);

  const raw = rawAnswers && typeof rawAnswers === "object" && !Array.isArray(rawAnswers) ? (rawAnswers as Record<string, unknown>) : {};
  // Answers to questions hidden by conditional logic are dropped, so they are never saved or required.
  const answers = pruneHidden(form.fields, cleanAnswers(form.fields, raw));
  if (Object.keys(validateAnswers(form.fields, answers)).length) {
    throw new HttpError(400, "Please check your answers and try again.");
  }
    // Countries, states and LGAs must be real ones.
  if (!geoAnswersValid(form.fields, answers)) {
    throw new HttpError(400, "Please check your answers and try again.");
  }
  // Uploaded files must be ones this form's own upload step accepted.
  const uploads = await import("./uploads");
  const fileIds = await uploads.verifyAnswerFiles(snap.id, form.fields, answers);

  // The owner's monthly submission allowance.
  const ownerId = String(snap.get("ownerId") ?? "");
  const profile = await getUserProfile(ownerId);
  const limit = (getPlan(profile?.plan ?? "free") ?? getPlan("free")!).limits.submissions;
  const now = new Date();
  const month = now.toISOString().slice(0, 7); // e.g. 2026-10
  const day = now.toISOString().slice(0, 10); // e.g. 2026-10-18
  const usageRef = adminDb.collection("usage").doc(`${ownerId}_${month}`);
  const dailyRef = adminDb.collection("usage_daily").doc(`${ownerId}_${day}`);
  const responseRef = snap.ref.collection("responses").doc();

  // One response per person: remember each email address (as a fingerprint) that has already responded.
  let onceRef: DocumentReference | null = null;
  if (form.availability.onePerPerson) {
    const emailField = form.fields.find((x) => x.type === "email");
    const raw = emailField ? answers[emailField.id] : undefined;
    const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
    if (!email) {
      throw new HttpError(400, "Enter your email address to submit. This form accepts one response per person.");
    }
    const key = createHash("sha256").update(email).digest("hex");
    onceRef = snap.ref.collection("submitters").doc(key);
    const masked = email.length > 3 ? `${email.slice(0, 2)}***${email.slice(-6)}` : "***";
    console.log(`[once] emailQuestions=${form.fields.filter((x) => x.type === "email").length} usingField=${emailField?.id} value=${masked} len=${email.length} key=${key.slice(0, 8)}`);
  }
  console.log(`[once] form=${snap.id} onePerPerson=${form.availability.onePerPerson} emailQuestion=${form.fields.some((x) => x.type === "email")} checking=${!!onceRef}`);

  await adminDb.runTransaction(async (tx) => {
    const already = onceRef ? await tx.get(onceRef) : null;
    if (onceRef) console.log(`[once] form=${snap.id} alreadyResponded=${!!already?.exists}`);
    if (already?.exists) {
      throw new HttpError(409, "Your response has already been recorded. This form accepts one response per person.");
    }
    const usage = await tx.get(usageRef);
    const used = usage.exists ? Number(usage.get("submissions") ?? 0) : 0;
    if (used >= limit) throw new HttpError(403, "This form isn't accepting responses right now.");

    if (onceRef) tx.set(onceRef, { at: FieldValue.serverTimestamp() });
    tx.set(responseRef, { answers, submittedAt: FieldValue.serverTimestamp() });
    tx.update(snap.ref, { responseCount: FieldValue.increment(1) });
    tx.set(usageRef, { ownerId, month, submissions: FieldValue.increment(1) }, { merge: true });
    tx.set(dailyRef, { ownerId, day, submissions: FieldValue.increment(1) }, { merge: true });
  });
  // The files now belong to a response, so the clean-up job leaves them alone.
  await uploads.markUploadsUsed(fileIds).catch((err) => console.error("[uploads] couldn't mark files used:", err));
    // Emails (confirmation and follow-ups). A problem here never fails the person's submission.
  try {
    const { enqueueEmailsForResponse, enqueueOwnerNotification, processDueEmails } = await import("./email-queue");
    // Tell the form's owner (or whoever they chose) about this response, if they switched that on.
    await enqueueOwnerNotification({ workspaceId: ownerId, form, responseId: responseRef.id, answers });
    // Don't let a public form be used to flood one person's inbox: skip the emails (not the response)
    // when the same address has already received 5 in the last hour.
    const emailIds = form.fields.filter((f) => f.type === "email").map((f) => f.id);
    const addresses = emailIds.map((id) => answers[id]).filter((v): v is string => typeof v === "string" && v.includes("@"));
    const allowed = (await Promise.all(addresses.map((a) => allowEmailTo(a)))).every(Boolean);
    if (allowed) await enqueueEmailsForResponse({ workspaceId: ownerId, form, responseId: responseRef.id, answers });
    // One run sends everything that was just queued, one email at a time.
    after(() => processDueEmails(10).catch((err) => console.error("[email] couldn't send:", err)));
  } catch (err) {
    console.error("[email] couldn't queue:", err);
  }

  // Optional hand-off to EventFlow Check-in. Runs after the guest has their reply, and does nothing unless the form
  // has "Send to Check-in" switched on. A problem here never affects the saved response.
  after(() =>
    import("./checkin")
      .then((m) => m.sendNewResponse({ form, formId: snap.id, responseId: responseRef.id, answers }))
      .catch((err) => console.error("[checkin] couldn't send:", err)),
  );
}

/* ---------- numbers for the dashboard ---------- */

/** How many forms and total responses this person has (counted by Firestore, so it stays cheap). */
export async function getFormTotals(uid: string) {
  const agg = await formsCol
    .where("ownerId", "==", uid)
    .aggregate({ forms: AggregateField.count(), responses: AggregateField.sum("responseCount") })
    .get();
  const d = agg.data();
  return { forms: d.forms, responses: Number(d.responses ?? 0) };
}

/** This month's submissions, and submissions over the last 7 days (today plus the 6 days before). */
export async function getUsageSummary(uid: string) {
  await connection();
  const now = new Date();
  const monthRef = adminDb.collection("usage").doc(`${uid}_${now.toISOString().slice(0, 7)}`);
  const dayRefs = Array.from({ length: 7 }, (_, i) =>
    adminDb.collection("usage_daily").doc(`${uid}_${new Date(now.getTime() - i * 86_400_000).toISOString().slice(0, 10)}`),
  );

  const [month, ...days] = await adminDb.getAll(monthRef, ...dayRefs);
  return {
    submissionsThisMonth: Number(month.get("submissions") ?? 0),
    responsesLast7Days: days.reduce((sum, d) => sum + Number(d.get("submissions") ?? 0), 0),
  };
}

/* ---------- contacts ---------- */

/** One row per response that has an email, across all of this person's forms, newest first. */
export async function listContacts(uid: string): Promise<Contact[]> {
  await connection();
  const forms = await formsCol.where("ownerId", "==", uid).limit(100).get();

  const perForm = await Promise.all(
    forms.docs.map(async (doc): Promise<Contact[]> => {
      const form = toFormDoc(doc.id, doc.data());
      const emailField = form.fields.find((f) => f.type === "email");
      if (!emailField) return [];
      const phoneField = form.fields.find((f) => f.type === "tel");
      const nameField =
        form.fields.find((f) => f.type === "name") ??
        form.fields.find((f) => f.type === "text" && /name/i.test(f.label));
      const rs = await doc.ref.collection("responses").orderBy("submittedAt", "desc").limit(200).get();
      const contacts: Contact[] = [];
      for (const r of rs.docs) {
        const answers = (r.get("answers") ?? {}) as Answers;
        const email = typeof answers[emailField.id] === "string" ? (answers[emailField.id] as string).trim() : "";
        if (!email) continue;

        const name = nameField ? answerText(nameField, answers) : "";
        const phone = phoneField && typeof answers[phoneField.id] === "string" ? (answers[phoneField.id] as string).trim() : "";
        contacts.push({
          id: `${doc.id}_${r.id}`,
          name: name || email.split("@")[0],
          email,
          phone: phone || undefined,
          formId: doc.id,
          formTitle: form.title || "Untitled form",
          receivedAt: iso(r.get("submittedAt")),
        });
      }
      return contacts;
    }),
  );

  return perForm
    .flat()
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .slice(0, 2000);
}

/* ---------- images for form design ---------- */

const MEDIA_FIELD: Record<MediaKind, "logoUrl" | "headerImageUrl" | "backgroundImageUrl" | "shareImageUrl"> = {
  share: "shareImageUrl",
  logo: "logoUrl",
  header: "headerImageUrl",
  background: "backgroundImageUrl",
};

export async function saveFormMedia(workspaceId: string, id: string, kind: MediaKind, data: Buffer, mime: string) {
  const snap = await getOwnedForm(workspaceId, id);
  if (!snap) throw new HttpError(404, "That form wasn't found.");

  await snap.ref.collection("media").doc(kind).set({ data, mime, updatedAt: FieldValue.serverTimestamp() });
  const url = `/api/media/${snap.id}/${kind}?v=${Date.now()}`;
  await snap.ref.update({ [MEDIA_FIELD[kind]]: url, updatedAt: FieldValue.serverTimestamp() });
  return { url };
}

export async function removeFormMedia(workspaceId: string, id: string, kind: MediaKind) {
  const snap = await getOwnedForm(workspaceId, id);
  if (!snap) throw new HttpError(404, "That form wasn't found.");
  await snap.ref.collection("media").doc(kind).delete();
  await snap.ref.update({ [MEDIA_FIELD[kind]]: "", updatedAt: FieldValue.serverTimestamp() });
}

/** Public: anyone can see a form's design images. */
export async function readFormMedia(id: string, kind: MediaKind) {
  if (!isFormId(id)) return null;
  const doc = await formsCol.doc(id).collection("media").doc(kind).get();
  const data = doc.get("data");
  const mime = doc.get("mime");
  if (!data || typeof mime !== "string") return null;
  return { data: data as Buffer, mime };
}