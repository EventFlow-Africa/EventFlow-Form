import { FieldValue } from "firebase-admin/firestore";
import { isEmailConfigured } from "./email";
import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { hasAutomations } from "./plans";
import { getUserProfile } from "./user-profile";
import type { Sequence, SequenceStep } from "./workspace-data";

const doc = (workspaceId: string) => adminDb.collection("automations").doc(workspaceId);

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export async function getSequence(workspaceId: string): Promise<Sequence | null> {
  const snap = await doc(workspaceId).get();
  if (!snap.exists) return null;
  const steps = Array.isArray(snap.get("steps")) ? (snap.get("steps") as SequenceStep[]) : [];
  if (!steps.length) return null;
  return { trigger: "form_submitted", active: snap.get("active") === true, steps };
}

async function assertPlan(workspaceId: string) {
  const profile = await getUserProfile(workspaceId);
  if (!hasAutomations(profile?.plan ?? "free")) {
    throw new HttpError(403, "Email sequences are included with Creator and higher plans.");
  }
}

/** Checks everything the browser sent. The active switch is never taken from here. */
function sanitizeSequence(input: unknown): SequenceStep[] {
  const raw = Array.isArray(obj(input).steps) ? (obj(input).steps as unknown[]) : [];
  if (raw.length < 1 || raw.length > 6) {
    throw new HttpError(400, "A sequence is one confirmation email plus up to 5 follow-ups.");
  }

  return raw.map((r, i): SequenceStep => {
    const s = obj(r);
    const kind = i === 0 ? "confirmation" : "follow-up";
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

export async function saveSequenceFor(workspaceId: string, input: unknown) {
  await assertPlan(workspaceId);
  const steps = sanitizeSequence(input);
  await doc(workspaceId).set({ trigger: "form_submitted", steps, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
}

/** Pausing cancels the emails that were already scheduled. */
async function cancelScheduled(workspaceId: string) {
  const q = await adminDb.collection("email_queue").where("workspaceId", "==", workspaceId).limit(500).get();
  const batch = adminDb.batch();
  q.docs.filter((d) => d.get("kind") !== "form-confirmation").forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export async function setSequenceActiveFor(workspaceId: string, active: boolean) {
  await assertPlan(workspaceId);

  if (active) {
    if (!isEmailConfigured()) throw new HttpError(503, "Email sending isn't set up yet.");
    if (!(await getSequence(workspaceId))) throw new HttpError(400, "Save your sequence first, then turn it on.");
  }

  await doc(workspaceId).set({ active, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  if (!active) await cancelScheduled(workspaceId);
}