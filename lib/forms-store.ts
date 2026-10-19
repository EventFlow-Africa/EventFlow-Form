import { FieldValue, type DocumentData, type Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { blankForm, validateForPublish, type Answers, type FormDoc, type FormResponse } from "./form-types";
import { ALL_CAPABILITIES, sanitizeFormInput } from "./form-validate";
import { getPlan } from "./plans";
import { getUserProfile } from "./user-profile";
import type { FormListItem } from "./workspace-data";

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
  if (used >= plan.limits.forms) {
    throw new FormLimitError(
      `Your ${plan.name} plan includes ${plan.limits.forms} ${plan.limits.forms === 1 ? "form" : "forms"}. Delete a form or upgrade to add more.`,
    );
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
  await adminDb.recursiveDelete(snap.ref);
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
  await adminDb.recursiveDelete(snap.ref.collection("responses"));
  await snap.ref.update({ responseCount: 0 });
}