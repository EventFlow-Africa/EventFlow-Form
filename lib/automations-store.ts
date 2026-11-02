import { FieldValue } from "firebase-admin/firestore";
import { isEmailConfigured } from "./email";
import { adminDb } from "./firebase-admin";
import { getOwnedForm, HttpError } from "./forms-store";
import { hasAutomations } from "./plans";
import { getUserProfile } from "./user-profile";
import type { Sequence, SequenceStep } from "./workspace-data";

/*
  Each form has its own sequence, saved under "<workspaceId>_<formId>".
  The old single sequence (saved under just the workspaceId) is only kept as a starting point
  for forms that don't have their own yet. It no longer sends anything.
*/
const col = adminDb.collection("automations");
const docFor = (workspaceId: string, formId?: string) => col.doc(formId ? `${workspaceId}_${formId}` : workspaceId);

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** One form's sequence. Without a formId, the old workspace-wide sequence (used only as a template). */
export async function getSequence(workspaceId: string, formId?: string): Promise<Sequence | null> {
  const snap = await docFor(workspaceId, formId).get();
  if (!snap.exists) return null;
  // Older sequences had a "confirmation" first step. That email now lives only in the form's own settings.
  const steps = Array.isArray(snap.get("steps"))
    ? (snap.get("steps") as SequenceStep[]).filter((s) => s.kind !== "confirmation")
    : [];
  if (!steps.length) return null;
  const fromName = typeof snap.get("fromName") === "string" ? (snap.get("fromName") as string) : "";
  return { trigger: "form_submitted", active: formId ? snap.get("active") === true : false, fromName, steps };
}

/** Which forms have a saved sequence, and which of those are switched on. */
export async function listSequenceStates(workspaceId: string): Promise<Map<string, { active: boolean }>> {
  const snap = await col.where("workspaceId", "==", workspaceId).limit(200).get();
  const out = new Map<string, { active: boolean }>();
  for (const d of snap.docs) {
    const formId = d.get("formId");
    if (typeof formId === "string") out.set(formId, { active: d.get("active") === true });
  }
  return out;
}

async function assertPlan(workspaceId: string) {
  const profile = await getUserProfile(workspaceId);
  if (!hasAutomations(profile?.plan ?? "free")) {
    throw new HttpError(403, "Email sequences and automation are included with the Influencer plan.");
  }
}

async function assertOwnForm(workspaceId: string, formId: unknown): Promise<string> {
  if (typeof formId !== "string" || !(await getOwnedForm(workspaceId, formId))) {
    throw new HttpError(404, "That form wasn't found.");
  }
  return formId;
}

/** Checks everything the browser sent. The active switch is never taken from here. */
function sanitizeSequence(input: unknown): SequenceStep[] {
  const raw = Array.isArray(obj(input).steps) ? (obj(input).steps as unknown[]) : [];
  if (raw.length < 1 || raw.length > 5) {
    throw new HttpError(400, "A sequence has between 1 and 5 emails.");
  }

  return raw.map((r, i): SequenceStep => {
    const s = obj(r);
    const kind = "follow-up" as const;
    const subject = typeof s.subject === "string" ? s.subject.replace(/[\r\n]+/g, " ").trim().slice(0, 200) : "";
    const body = typeof s.body === "string" ? s.body.trim().slice(0, 5000) : "";
    if (!subject || !body) throw new HttpError(400, `Email ${i + 1} needs a subject and a message.`);

    let waitHours: number | undefined;
    if (kind === "follow-up") {
      const h = Number(s.waitHours);
      if (!Number.isInteger(h) || h < 1 || h > 720) {
        throw new HttpError(400, `Email ${i + 1}: wait between 1 and 720 hours.`);
      }
      waitHours = h;
    }

    const id = typeof s.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(s.id) ? s.id : crypto.randomUUID();
    return { id, kind, ...(waitHours ? { waitHours } : {}), subject, body };
  });
}

/** The name people see as the sender of this sequence's emails. Empty means the form's sender name. */
function sanitizeFromName(input: unknown): string {
  const v = obj(input).fromName;
  return typeof v === "string" ? v.replace(/["<>\\\r\n,;]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) : "";
}

export async function saveSequenceFor(workspaceId: string, formId: unknown, input: unknown) {
  await assertPlan(workspaceId);
  const id = await assertOwnForm(workspaceId, formId);
  const steps = sanitizeSequence(input);
  await docFor(workspaceId, id).set(
    { workspaceId, formId: id, trigger: "form_submitted", fromName: sanitizeFromName(input), steps, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
}

/** Pausing cancels this form's emails that were already scheduled. */
async function cancelScheduled(workspaceId: string, formId: string) {
  const q = await adminDb
    .collection("email_queue")
    .where("workspaceId", "==", workspaceId)
    .where("formId", "==", formId)
    .limit(500)
    .get();
  const batch = adminDb.batch();
  q.docs.filter((d) => d.get("kind") !== "form-confirmation").forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export async function setSequenceActiveFor(workspaceId: string, formId: unknown, active: boolean) {
  await assertPlan(workspaceId);
  const id = await assertOwnForm(workspaceId, formId);

  if (active) {
    if (!isEmailConfigured()) throw new HttpError(503, "Email sending isn't set up yet.");
    if (!(await getSequence(workspaceId, id))) throw new HttpError(400, "Save your sequence first, then turn it on.");
  }

  await docFor(workspaceId, id).set({ active, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  if (!active) await cancelScheduled(workspaceId, id);
}

/** Called when a form is deleted. */
export async function deleteSequenceFor(workspaceId: string, formId: string) {
  await docFor(workspaceId, formId).delete().catch(() => {});
}