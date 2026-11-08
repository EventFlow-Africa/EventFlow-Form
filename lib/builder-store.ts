import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { getPlatformSettings } from "./platform-settings";
import type { BuilderConversation, BuilderMessage, FormDraft } from "./workspace-data";

/** Default AI messages per person per day. The live value is set in Admin > Settings. */
export const AI_DAILY_LIMIT = 40;

/** How many voice-note transcriptions one person can run per day (separate from the message cap). */
export const VOICE_DAILY_LIMIT = 20;

const conversations = adminDb.collection("builder_conversations");

export async function loadConversation(uid: string): Promise<BuilderConversation> {
  const snap = await conversations.doc(uid).get();
  const messages = snap.exists && Array.isArray(snap.get("messages")) ? (snap.get("messages") as BuilderMessage[]) : [];
  return { conversationId: uid, messages };
}

/**
 * The form being built, kept separately from the message list so it is never lost,
 * even in a long chat where the message that produced it has scrolled out of the last 30.
 */
export async function loadLatestDraft(uid: string): Promise<FormDraft | undefined> {
  const snap = await conversations.doc(uid).get();
  if (!snap.exists) return undefined;
  const saved = snap.get("draft") as FormDraft | null | undefined;
  if (saved) return saved;
  const messages = Array.isArray(snap.get("messages")) ? (snap.get("messages") as BuilderMessage[]) : [];
  return [...messages].reverse().find((m) => m.draft)?.draft;
}

export async function saveTurn(uid: string, user: BuilderMessage, reply: BuilderMessage) {
  const current = await loadConversation(uid);
  const previousDraft = await loadLatestDraft(uid);
  // JSON round trip drops undefined values, which Firestore refuses. Keep the last 30 messages.
  const messages = JSON.parse(JSON.stringify([...current.messages, user, reply].slice(-30)));
  const draft = JSON.parse(JSON.stringify(reply.draft ?? previousDraft ?? null));
  await conversations.doc(uid).set({ messages, draft, updatedAt: FieldValue.serverTimestamp() });
}

/** Everything the builder needs about this person, in ONE read (messages and the saved form). */
export async function loadState(uid: string): Promise<{ messages: BuilderMessage[]; draft?: FormDraft }> {
  const snap = await conversations.doc(uid).get();
  if (!snap.exists) return { messages: [] };
  const messages = Array.isArray(snap.get("messages")) ? (snap.get("messages") as BuilderMessage[]) : [];
  const saved = snap.get("draft") as FormDraft | null | undefined;
  return { messages, draft: saved ?? [...messages].reverse().find((m) => m.draft)?.draft };
}

/** Saves a turn and counts it, in one go, without re-reading what the caller already has. */
export async function saveTurnFast(
  uid: string,
  state: { messages: BuilderMessage[]; draft?: FormDraft },
  user: BuilderMessage,
  reply: BuilderMessage,
) {
  const messages = JSON.parse(JSON.stringify([...state.messages, user, reply].slice(-30)));
  const draft = JSON.parse(JSON.stringify(reply.draft ?? state.draft ?? null));
  await Promise.all([
    conversations.doc(uid).set({ messages, draft, updatedAt: FieldValue.serverTimestamp() }),
    recordUse(uid),
  ]);
}

export async function clearConversation(uid: string) {
  await conversations.doc(uid).delete();
}

const usageRef = (uid: string) => adminDb.collection("ai_usage").doc(`${uid}_${new Date().toISOString().slice(0, 10)}`);

export async function assertQuota(uid: string) {
  const [snap, settings] = await Promise.all([usageRef(uid).get(), getPlatformSettings()]);
  if (Number(snap.get("messages") ?? 0) >= settings.aiDailyLimit) {
    throw new HttpError(429, "You've reached today's AI limit. Try again tomorrow, or build the form manually.");
  }
}

export async function recordUse(uid: string) {
  await usageRef(uid).set({ userId: uid, messages: FieldValue.increment(1) }, { merge: true });
}

/* ---------- voice notes: same daily document, separate `voice` counter ---------- */

export async function assertVoiceQuota(uid: string) {
  const snap = await usageRef(uid).get();
  if (Number(snap.get("voice") ?? 0) >= VOICE_DAILY_LIMIT) {
    throw new HttpError(429, "You've reached today's voice note limit. You can still type your request.");
  }
}

export async function recordVoiceUse(uid: string) {
  await usageRef(uid).set({ userId: uid, voice: FieldValue.increment(1) }, { merge: true });
}