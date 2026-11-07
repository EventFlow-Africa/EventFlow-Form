/*
  Files that people upload through a form (the "File upload" question).
  Place at: lib/uploads.ts

  How it works, in plain words:
  1. The form asks us for permission to upload one file. We check the form, the file type, the size (5 MB)
     and that the form's owner still has storage left. Then we hand out a one-time signed ticket.
  2. The person's browser sends the file straight to Cloudinary with that ticket (it never passes through
     our server, which is why a 5 MB file works on Vercel).
  3. The form tells us it finished. We ask Cloudinary how big the file really is, re-check the 5 MB limit and
     the owner's storage, and only then count it.
  4. When the response is submitted, we make sure each file in it is one we accepted for that very question.
  Files nobody submits are removed by the daily clean-up, and files are removed when a form or its
  responses are deleted.
*/

import { createHash, randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { FILE_TYPES, MAX_FILE_BYTES, fileExt, type Answers, type FormField } from "./form-types";
import { HttpError } from "./forms-store";
import { formatBytes, storageLimitBytes } from "./plans";
import { getUserProfile } from "./user-profile";

const uploadsCol = adminDb.collection("form_uploads");
const usageCol = adminDb.collection("storage_usage");

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_RE = /^[a-f0-9]{24}$/;

/* ---------- Cloudinary ---------- */

function cloudinary() {
  const name = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!name || !key || !secret) throw new HttpError(503, "File uploads aren't available right now.");
  return { name, key, secret };
}

const signParams = (params: Record<string, string | number>, secret: string) =>
  createHash("sha1")
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join("&") + secret,
    )
    .digest("hex");

type Asset = { bytes: number; url: string };

/** Asks Cloudinary what is really stored there. Null when the file isn't there. */
async function readAsset(publicId: string, resourceType: string): Promise<Asset | null> {
  const { name, key, secret } = cloudinary();
  const path = publicId.split("/").map(encodeURIComponent).join("/");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${name}/resources/${resourceType}/upload/${path}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new HttpError(502, "We couldn't check your file. Please try again.");
  const data = (await res.json()) as { bytes?: number; secure_url?: string };
  if (typeof data.bytes !== "number" || typeof data.secure_url !== "string") return null;
  return { bytes: data.bytes, url: data.secure_url };
}

async function destroyAsset(publicId: string, resourceType: string): Promise<void> {
  const { name, key, secret } = cloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: key,
    signature: signParams({ public_id: publicId, timestamp }, secret),
  });
  const res = await fetch(`https://api.cloudinary.com/v1_1/${name}/${resourceType}/destroy`, { method: "POST", body });
  if (!res.ok) throw new Error(`Cloudinary destroy failed (${res.status})`);
}

/* ---------- storage ---------- */

async function limitFor(workspaceId: string): Promise<number> {
  const profile = await getUserProfile(workspaceId);
  return storageLimitBytes(profile?.plan ?? "free");
}

export async function getStorageUsage(workspaceId: string): Promise<{ used: number; limit: number }> {
  const [snap, limit] = await Promise.all([usageCol.doc(workspaceId).get(), limitFor(workspaceId)]);
  return { used: Math.max(0, Number(snap.get("bytes") ?? 0)), limit };
}

const FULL = "This form can't accept more files right now. Please let the form's owner know.";

/** Stops one person from asking for hundreds of upload tickets. */
async function limitTickets(ip: string) {
  const hour = new Date().toISOString().slice(0, 13);
  const ref = adminDb.collection("upload_limits").doc(`${createHash("sha256").update(ip).digest("hex").slice(0, 32)}_${hour}`);
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const n = snap.exists ? Number(snap.get("n") ?? 0) : 0;
    if (n >= 40) throw new HttpError(429, "Too many uploads. Please try again later.");
    tx.set(ref, { n: n + 1, at: Timestamp.now() });
  });
}

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/* ---------- step 1: permission to upload ---------- */

export async function prepareUpload(slug: string, input: unknown, ip: string) {
  const { name: cloudName, key, secret } = cloudinary();
  if (!SLUG_RE.test(slug) || slug.length > 80) throw new HttpError(404, "This form doesn't exist.");

  const body = obj(input);
  const fieldId = typeof body.fieldId === "string" ? body.fieldId : "";
  const fileName = typeof body.name === "string" ? body.name.slice(0, 200) : "";
  const size = Number(body.size);

  const found = await adminDb.collection("forms").where("slug", "==", slug).limit(1).get();
  const form = found.docs[0];
  if (!form || form.get("status") !== "published") throw new HttpError(404, "This form isn't accepting responses.");

  const fields: unknown[] = Array.isArray(form.get("fields")) ? form.get("fields") : [];
  const field = fields.find((f) => obj(f).id === fieldId && obj(f).type === "file");
  if (!field) throw new HttpError(400, "That question doesn't take files.");

  const ext = fileExt(fileName);
  const kind = FILE_TYPES[ext];
  if (!kind) throw new HttpError(400, "That type of file isn't allowed. Choose a PDF, picture, Word, Excel, PowerPoint, text or CSV file.");
  if (!Number.isFinite(size) || size <= 0) throw new HttpError(400, "That file looks empty.");
  if (size > MAX_FILE_BYTES) throw new HttpError(413, "That file is over 5 MB. Choose a smaller one.");

  await limitTickets(ip);

  const workspaceId = String(form.get("ownerId") ?? "");
  const { used, limit } = await getStorageUsage(workspaceId);
  if (used + size > limit) throw new HttpError(403, FULL);

  const uploadId = randomBytes(12).toString("hex");
  const publicId = `eventflow/${workspaceId}/${form.id}/${uploadId}${kind === "raw" ? `.${ext}` : ""}`;
  const timestamp = Math.floor(Date.now() / 1000);

  await uploadsCol.doc(uploadId).set({
    formId: form.id,
    workspaceId,
    fieldId,
    publicId,
    resourceType: kind,
    name: fileName.replace(/[\r\n]+/g, " ").trim().slice(0, 120),
    declaredBytes: size,
    state: "signed",
    createdAt: Timestamp.now(),
  });

  return {
    uploadId,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${kind}/upload`,
    apiKey: key,
    timestamp,
    publicId,
    signature: signParams({ public_id: publicId, timestamp }, secret),
  };
}

/* ---------- step 3: the file arrived ---------- */

export async function confirmUpload(slug: string, uploadIdRaw: unknown) {
  if (typeof uploadIdRaw !== "string" || !ID_RE.test(uploadIdRaw)) throw new HttpError(400, "Please upload your file again.");
  const ref = uploadsCol.doc(uploadIdRaw);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(400, "Please upload your file again.");

  const form = await adminDb.collection("forms").doc(String(snap.get("formId"))).get();
  if (!form.exists || form.get("slug") !== slug) throw new HttpError(400, "Please upload your file again.");

  // Asked twice: give the same answer.
  if (snap.get("state") !== "signed") {
    if (typeof snap.get("url") === "string") {
      return { url: snap.get("url") as string, name: String(snap.get("name") ?? ""), bytes: Number(snap.get("bytes") ?? 0) };
    }
    throw new HttpError(400, "Please upload your file again.");
  }

  const publicId = String(snap.get("publicId"));
  const resourceType = String(snap.get("resourceType"));
  const workspaceId = String(snap.get("workspaceId"));

  const asset = await readAsset(publicId, resourceType);
  if (!asset) throw new HttpError(400, "The upload didn't finish. Please try again.");

  const reject = async (status: number, message: string): Promise<never> => {
    await destroyAsset(publicId, resourceType).catch(() => {});
    await ref.delete().catch(() => {});
    throw new HttpError(status, message);
  };

  if (asset.bytes > MAX_FILE_BYTES) await reject(413, "That file is over 5 MB. Choose a smaller one.");

  const limit = await limitFor(workspaceId);
  const usageRef = usageCol.doc(workspaceId);
  const counted = await adminDb.runTransaction(async (tx) => {
    const usage = await tx.get(usageRef);
    const used = Math.max(0, Number(usage.get("bytes") ?? 0));
    if (used + asset.bytes > limit) return false;
    tx.set(usageRef, { bytes: used + asset.bytes }, { merge: true });
    tx.update(ref, { state: "ready", bytes: asset.bytes, url: asset.url, confirmedAt: Timestamp.now() });
    return true;
  });
  if (!counted) await reject(403, FULL);

  return { url: asset.url, name: String(snap.get("name") ?? ""), bytes: asset.bytes };
}

/* ---------- step 4: sending the response ---------- */

/** Makes sure every file in a response was accepted for that question of that form. Returns their ids. */
export async function verifyAnswerFiles(formId: string, fields: FormField[], answers: Answers): Promise<string[]> {
  const ids: string[] = [];
  for (const f of fields) {
    if (f.type !== "file") continue;
    const url = answers[f.id];
    if (typeof url !== "string" || !url) continue;
    const q = await uploadsCol.where("url", "==", url).limit(1).get();
    const d = q.docs[0];
    if (!d || d.get("formId") !== formId || d.get("fieldId") !== f.id || !["ready", "used"].includes(String(d.get("state")))) {
      throw new HttpError(400, "Please upload your file again.");
    }
    ids.push(d.id);
  }
  return ids;
}

export async function markUploadsUsed(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const batch = adminDb.batch();
  for (const id of ids) batch.update(uploadsCol.doc(id), { state: "used", usedAt: Timestamp.now() });
  await batch.commit();
}

/* ---------- clean-up ---------- */

/** Removes every file of a form (when the form or all its responses are deleted) and gives the space back. */
export async function deleteFormUploads(formId: string): Promise<void> {
  for (let round = 0; round < 10; round++) {
    const snap = await uploadsCol.where("formId", "==", formId).limit(200).get();
    if (snap.empty) return;
    const freed = new Map<string, number>();
    for (const d of snap.docs) {
      try {
        await destroyAsset(String(d.get("publicId")), String(d.get("resourceType")));
      } catch (err) {
        console.error("[uploads] couldn't delete a file:", err);
      }
      if (d.get("state") === "ready" || d.get("state") === "used") {
        const w = String(d.get("workspaceId"));
        freed.set(w, (freed.get(w) ?? 0) + Number(d.get("bytes") ?? 0));
      }
      await d.ref.delete();
    }
    for (const [workspaceId, bytes] of freed) {
      if (bytes > 0) await usageCol.doc(workspaceId).set({ bytes: FieldValue.increment(-bytes) }, { merge: true });
    }
  }
}

/** Run daily. Removes tickets that were never used and files that were never sent with a response. */
export async function purgeStaleUploads(): Promise<{ removed: number }> {
  const now = Date.now();
  const snap = await uploadsCol.where("createdAt", "<", Timestamp.fromMillis(now - 2 * 3600 * 1000)).limit(300).get();
  let removed = 0;
  const freed = new Map<string, number>();
  for (const d of snap.docs) {
    const state = String(d.get("state"));
    const age = now - ((d.get("createdAt") as Timestamp).toMillis?.() ?? now);
    if (state === "used") continue;
    if (state === "ready" && age < 24 * 3600 * 1000) continue;
    try {
      await destroyAsset(String(d.get("publicId")), String(d.get("resourceType")));
    } catch (err) {
      console.error("[uploads] couldn't delete a stale file:", err);
    }
    if (state === "ready") {
      const w = String(d.get("workspaceId"));
      freed.set(w, (freed.get(w) ?? 0) + Number(d.get("bytes") ?? 0));
    }
    await d.ref.delete();
    removed += 1;
  }
  for (const [workspaceId, bytes] of freed) {
    if (bytes > 0) await usageCol.doc(workspaceId).set({ bytes: FieldValue.increment(-bytes) }, { merge: true });
  }

  // Old rate-limit counters.
  const old = await adminDb.collection("upload_limits").where("at", "<", Timestamp.fromMillis(now - 48 * 3600 * 1000)).limit(300).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  return { removed };
}

export { formatBytes };