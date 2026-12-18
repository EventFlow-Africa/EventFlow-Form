/*
  "Send to Check-in": an optional hand-off of each new response to EventFlow Check-in.

  Everything for this feature lives in this file, the routes under app/api/forms/[id]/checkin, app/api/cron/checkin,
  and two screen files (CheckinSettings, CheckinStatus). To remove the feature, delete those and the three small
  hooks (forms-store.ts, SettingsTab.tsx, ResponsesTab.tsx). Nothing here touches Check-in's own database.

  Where things are kept (all under the form, so deleting the form deletes them):
    forms/{formId}/integrations/checkin           the private settings, including the key. Never sent to the browser.
    forms/{formId}/checkin_deliveries/{responseId}  one status per response: sent / duplicate / retrying / failed
  And one small queue for retries:
    checkin_queue/{formId}_{responseId}           what the cron route retries
*/

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { FieldValue, Timestamp, type QueryDocumentSnapshot, type Transaction } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import { answerText, type Answers, type FormDoc } from "./form-types";

/* ---------- types ---------- */

export type CheckinMapping = { nameFieldId: string; emailFieldId: string; phoneFieldId: string };
type Notice = { code: string; message: string; at: string };

type Stored = {
  enabled: boolean;
  address: string;
  key: string;
  mapping: CheckinMapping;
  attention: Notice | null;
  warning: Notice | null;
  lastTestAt: number;
};

/** What the browser is allowed to see: the key is never included, only a masked hint. */
export type CheckinPublic = {
  enabled: boolean;
  address: string;
  hasKey: boolean;
  keyMasked: string;
  mapping: CheckinMapping;
  attention: Notice | null;
  warning: Notice | null;
};

export type DeliveryStatus = "sent" | "duplicate" | "retrying" | "failed";
export type Delivery = {
  responseId: string;
  status: DeliveryStatus;
  reason: string;
  attempts: number;
  code: string;
  ticketUrl: string;
  registrationStatus: string;
  updatedAt: string;
};

export class CheckinError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Waits before retry 1, 2 and 3 (the cron route picks them up, so each is "at least this long"). */
const RETRY_DELAYS_MS = [5_000, 30_000, 300_000];
const REQUEST_TIMEOUT_MS = 10_000;

const settingsRef = (formId: string) => adminDb.collection("forms").doc(formId).collection("integrations").doc("checkin");
const deliveryRef = (formId: string, responseId: string) =>
  adminDb.collection("forms").doc(formId).collection("checkin_deliveries").doc(responseId);
const queueRef = (formId: string, responseId: string) => adminDb.collection("checkin_queue").doc(`${formId}_${responseId}`);

const EMPTY_MAPPING: CheckinMapping = { nameFieldId: "", emailFieldId: "", phoneFieldId: "" };

/* ---------- settings ---------- */

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
const notice = (v: unknown): Notice | null => {
  if (!v || typeof v !== "object") return null;
  const n = v as Record<string, unknown>;
  const code = str(n.code, 60);
  return code ? { code, message: str(n.message, 300), at: str(n.at, 40) } : null;
};

async function readStored(formId: string): Promise<Stored> {
  const snap = await settingsRef(formId).get();
  const d = (snap.data() ?? {}) as Record<string, unknown>;
  const m = (d.mapping && typeof d.mapping === "object" ? d.mapping : {}) as Record<string, unknown>;
  return {
    enabled: d.enabled === true,
    address: str(d.address),
    key: str(d.key, 300),
    mapping: { nameFieldId: str(m.nameFieldId, 64), emailFieldId: str(m.emailFieldId, 64), phoneFieldId: str(m.phoneFieldId, 64) },
    attention: notice(d.attention),
    warning: notice(d.warning),
    lastTestAt: typeof d.lastTestAt === "number" ? d.lastTestAt : 0,
  };
}

const mask = (key: string) => (key ? `efk_••••${key.slice(-4)}` : "");

export async function getPublicSettings(formId: string): Promise<CheckinPublic> {
  const s = await readStored(formId);
  return {
    enabled: s.enabled,
    address: s.address,
    hasKey: !!s.key,
    keyMasked: mask(s.key),
    mapping: s.mapping,
    attention: s.attention,
    warning: s.warning,
  };
}

/* ---------- the address: our server will call it, so it must be a real public https address ---------- */

function isPrivateIp(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
  if (isIP(v) === 4) {
    const [a, b] = v.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  if (isIP(v) === 6) return v === "::" || v === "::1" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v);
  return false;
}

export function parseAddress(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new CheckinError(400, "Enter the full Check-in address, starting with https://");
  }
  if (url.protocol !== "https:") throw new CheckinError(400, "The Check-in address must start with https://");
  if (url.username || url.password) throw new CheckinError(400, "Don't put a username or password in the address.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || (isIP(host.replace(/^\[|\]$/g, "")) && isPrivateIp(host.replace(/^\[|\]$/g, "")))) {
    throw new CheckinError(400, "That address isn't a public website address.");
  }
  return url;
}

/** Checked again at send time, so a name that later points inside our network is refused. */
async function assertPublicHost(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new Error("The Check-in address points to a private network.");
    return;
  }
  const found = await lookup(host, { all: true });
  if (!found.length || found.some((a) => isPrivateIp(a.address))) throw new Error("The Check-in address points to a private network.");
}

/* ---------- saving the settings ---------- */

export async function saveSettings(
  formId: string,
  form: FormDoc,
  input: { enabled?: unknown; address?: unknown; key?: unknown; mapping?: unknown },
): Promise<CheckinPublic> {
  const prev = await readStored(formId);
  const enabled = input.enabled === true;
  const address = str(input.address).trim();
  const typedKey = str(input.key, 300).trim();
  const m = (input.mapping && typeof input.mapping === "object" ? input.mapping : {}) as Record<string, unknown>;
  const mapping: CheckinMapping = {
    nameFieldId: str(m.nameFieldId, 64),
    emailFieldId: str(m.emailFieldId, 64),
    phoneFieldId: str(m.phoneFieldId, 64),
  };

  if (address) parseAddress(address);
  if (typedKey && !/^efk_\S{6,250}$/.test(typedKey)) throw new CheckinError(400, "A Check-in key starts with efk_ and has no spaces.");
  const key = typedKey || prev.key;

  const field = (id: string) => form.fields.find((f) => f.id === id);
  if (mapping.nameFieldId && !["name", "text"].includes(field(mapping.nameFieldId)?.type ?? "")) {
    throw new CheckinError(400, "Choose a Name or Short text question for the guest's name.");
  }
  if (mapping.emailFieldId && field(mapping.emailFieldId)?.type !== "email") {
    throw new CheckinError(400, "Choose an Email question for the guest's email.");
  }
  if (mapping.phoneFieldId && !["tel", "text"].includes(field(mapping.phoneFieldId)?.type ?? "")) {
    throw new CheckinError(400, "Choose a Phone number or Short text question for the guest's phone.");
  }
  const picked = [mapping.nameFieldId, mapping.emailFieldId, mapping.phoneFieldId].filter(Boolean);
  if (new Set(picked).size !== picked.length) throw new CheckinError(400, "Each of Name, Email and Phone needs its own question.");

  if (enabled) {
    if (!address) throw new CheckinError(400, "Add the Check-in address first.");
    if (!key) throw new CheckinError(400, "Add the Check-in key first.");
    if (!mapping.nameFieldId || !mapping.emailFieldId) throw new CheckinError(400, "Choose which questions are the guest's Name and Email.");
  }

  const keyChanged = !!typedKey && typedKey !== prev.key;
  await settingsRef(formId).set(
    {
      enabled,
      address,
      key,
      mapping,
      updatedAt: FieldValue.serverTimestamp(),
      // A new key or address gives the connection a fresh start.
      ...(keyChanged || address !== prev.address ? { attention: null, warning: null } : {}),
    },
    { merge: true },
  );
  return getPublicSettings(formId);
}

/* ---------- building what we send ---------- */

type Built = { ok: true; body: Record<string, unknown> } | { ok: false; reason: string };

export function buildPayload(form: FormDoc, mapping: CheckinMapping, answers: Answers, submissionId: string): Built {
  const field = (id: string) => form.fields.find((f) => f.id === id);
  const nameF = field(mapping.nameFieldId);
  const emailF = field(mapping.emailFieldId);
  if (!nameF || !emailF) return { ok: false, reason: "The Name or Email question chosen in the Check-in settings no longer exists." };

  const name = answerText(nameF, answers).replace(/\s+/g, " ").trim();
  const email = answerText(emailF, answers).trim();
  if (name.length < 2) return { ok: false, reason: "This response has no valid name (it needs at least 2 characters)." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, reason: "This response has no valid email address." };

  const phoneF = mapping.phoneFieldId ? field(mapping.phoneFieldId) : undefined;
  const phone = phoneF ? answerText(phoneF, answers).trim() : "";

  const used = new Set([mapping.nameFieldId, mapping.emailFieldId, mapping.phoneFieldId]);
  const list: { question: string; answer: string }[] = [];
  for (const f of form.fields) {
    if (f.type === "heading" || used.has(f.id)) continue;
    const value = answerText(f, answers).trim();
    if (!value) continue;
    list.push({ question: f.label.trim().slice(0, 200) || "Question", answer: value.slice(0, 1000) });
    if (list.length >= 30) break;
  }

  return {
    ok: true,
    body: {
      name: name.slice(0, 200),
      email: email.slice(0, 254),
      ...(phone ? { phone: phone.slice(0, 40) } : {}),
      ...(list.length ? { answers: list } : {}),
      submissionId,
    },
  };
}

/* ---------- what Check-in's answer means ---------- */

export type Outcome =
  | { kind: "sent" | "duplicate"; code: string; ticketUrl: string; registrationStatus: string }
  | { kind: "retry"; reason: string }
  | { kind: "final"; reason: string; notice?: "attention" | "warning"; errorCode: string };

const MESSAGES: Record<string, string> = {
  invalid_key: "Check-in didn't accept the key. It may have been replaced or turned off.",
  event_not_live: "The Check-in event isn't open for registration yet.",
  registration_paused: "Registration is paused in Check-in.",
  event_full: "The Check-in event is full.",
  invalid_request: "Check-in couldn't accept this guest. The name needs 2 or more characters and the email must be valid.",
};

/** The plain-words reason of a failed or retrying outcome ("" for a success). */
const reasonOf = (o: Outcome) => ("reason" in o ? o.reason : "");

export function interpret(status: number, data: unknown): Outcome {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const errorCode = typeof d.error === "string" ? d.error : "";
  const info = {
    code: str(d.code, 40),
    ticketUrl: typeof d.ticketUrl === "string" && /^https:\/\//i.test(d.ticketUrl) ? d.ticketUrl.slice(0, 500) : "",
    registrationStatus: str(d.registrationStatus, 20),
  };

  if (status === 201) return { kind: "sent", ...info };
  if (status === 200) return { kind: d.status === "created" ? "sent" : "duplicate", ...info };
  if (status === 400) return { kind: "final", reason: MESSAGES.invalid_request, errorCode: errorCode || "invalid_request" };
  if (status === 401) return { kind: "final", reason: MESSAGES.invalid_key, notice: "attention", errorCode: "invalid_key" };
  if (status === 403) {
    const code = errorCode === "registration_paused" ? "registration_paused" : "event_not_live";
    return { kind: "final", reason: MESSAGES[code], notice: "warning", errorCode: code };
  }
  if (status === 409) return { kind: "final", reason: MESSAGES.event_full, notice: "warning", errorCode: "event_full" };
  if (status === 408 || status === 429 || status >= 500) return { kind: "retry", reason: `Check-in had a problem (error ${status}).` };
  if (status >= 300 && status < 400) return { kind: "final", reason: "The Check-in address redirected somewhere else. Use the final address.", errorCode: "redirect" };
  return { kind: "final", reason: `Check-in answered with an unexpected error (${status}).`, errorCode: `http_${status}` };
}

async function post(address: string, key: string, body: Record<string, unknown>): Promise<Outcome> {
  let url: URL;
  try {
    url = parseAddress(address);
    await assertPublicHost(url);
  } catch (err) {
    return { kind: "final", reason: err instanceof Error ? err.message : "The Check-in address isn't usable.", errorCode: "bad_address" };
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      redirect: "manual", // never follow a redirect to somewhere unexpected
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const data = await res.json().catch(() => null);
    return interpret(res.status, data);
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return { kind: "retry", reason: timedOut ? "Check-in didn't answer in time." : "Couldn't reach Check-in." };
  }
}

/* ---------- notices for the owner ---------- */

async function setNotice(formId: string, which: "attention" | "warning", code: string, message: string) {
  await settingsRef(formId).set({ [which]: { code, message, at: new Date().toISOString() } }, { merge: true });
}
const clearNotices = (formId: string) => settingsRef(formId).set({ attention: null, warning: null }, { merge: true });

/* ---------- one delivery attempt ---------- */

async function loadForm(formId: string): Promise<FormDoc | null> {
  const snap = await adminDb.collection("forms").doc(formId).get();
  if (!snap.exists) return null;
  const { toFormDoc } = await import("./forms-store"); // loaded here so forms-store can load this file without a loop
  return toFormDoc(snap.id, snap.data() ?? {});
}

async function record(formId: string, responseId: string, attempts: number, o: Outcome, s: Stored): Promise<DeliveryStatus> {
  const base = { submissionId: responseId, attempts, lastAttemptAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };

  if (o.kind === "sent" || o.kind === "duplicate") {
    await deliveryRef(formId, responseId).set(
      { ...base, status: o.kind, reason: "", code: o.code, ticketUrl: o.ticketUrl, registrationStatus: o.registrationStatus },
      { merge: true },
    );
    await queueRef(formId, responseId).delete().catch(() => {});
    if (s.attention || s.warning) await clearNotices(formId).catch(() => {});
    return o.kind;
  }

  if (o.kind === "retry" && attempts <= RETRY_DELAYS_MS.length) {
    await deliveryRef(formId, responseId).set({ ...base, status: "retrying", reason: o.reason }, { merge: true });
    await queueRef(formId, responseId).set({
      formId,
      responseId,
      attempts,
      nextAttemptAt: Timestamp.fromMillis(Date.now() + RETRY_DELAYS_MS[attempts - 1]),
    });
    return "retrying";
  }

  const reason = o.kind === "retry" ? `${reasonOf(o)} Gave up after ${attempts} tries.` : reasonOf(o);
  await deliveryRef(formId, responseId).set({ ...base, status: "failed", reason }, { merge: true });
  await queueRef(formId, responseId).delete().catch(() => {});
  if (o.kind === "final" && o.notice) await setNotice(formId, o.notice, o.errorCode, o.reason).catch(() => {});
  console.error(`[checkin] form ${formId} response ${responseId}: ${reason}`);
  return "failed";
}

/**
 * Sends one response to Check-in and records the result. Returns null when the integration is off (nothing happens).
 * `attempts` is how many tries were already made: 0 for a new response or a Resend.
 */
export async function attempt(
  formId: string,
  responseId: string,
  opts: { form?: FormDoc; answers?: Answers; attempts?: number; fromQueue?: boolean } = {},
): Promise<DeliveryStatus | null> {
  const s = await readStored(formId);

  if (!s.enabled || !s.address || !s.key) {
    if (opts.fromQueue) {
      await queueRef(formId, responseId).delete().catch(() => {});
      await deliveryRef(formId, responseId)
        .set({ status: "failed", reason: "Send to Check-in was switched off before this could be sent.", updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        .catch(() => {});
    }
    return null;
  }

  const form = opts.form ?? (await loadForm(formId));
  if (!form) {
    await queueRef(formId, responseId).delete().catch(() => {});
    return null;
  }

  let answers = opts.answers;
  if (!answers) {
    const r = await adminDb.collection("forms").doc(formId).collection("responses").doc(responseId).get();
    if (!r.exists) {
      await queueRef(formId, responseId).delete().catch(() => {});
      return null;
    }
    answers = (r.get("answers") ?? {}) as Answers;
  }

  const attempts = (opts.attempts ?? 0) + 1;
  const built = buildPayload(form, s.mapping, answers, responseId);
  const outcome: Outcome = built.ok ? await post(s.address, s.key, built.body) : { kind: "final", reason: built.reason, errorCode: "invalid_request" };
  return record(formId, responseId, attempts, outcome, s);
}

/** The hook called by saveResponse, after the response is saved and the guest has their reply. */
export function sendNewResponse(input: { form: FormDoc; formId: string; responseId: string; answers: Answers }) {
  return attempt(input.formId, input.responseId, { form: input.form, answers: input.answers, attempts: 0 });
}

/** Owner pressed Resend. Only failed deliveries can be resent. */
export async function resend(formId: string, responseId: string): Promise<DeliveryStatus | null> {
  const d = await deliveryRef(formId, responseId).get();
  if (!d.exists || d.get("status") !== "failed") throw new CheckinError(400, "Only a failed delivery can be sent again.");
  return attempt(formId, responseId, { attempts: 0 });
}

/** Called by the cron route: retries what is due. Each item is leased first, so two runs never send the same one. */
export async function processDueCheckins(budgetMs = 45_000, limit = 25) {
  const started = Date.now();
  const due = await adminDb
    .collection("checkin_queue")
    .where("nextAttemptAt", "<=", Timestamp.now())
    .orderBy("nextAttemptAt")
    .limit(limit)
    .get();

  let tried = 0;
  for (const doc of due.docs) {
    if (Date.now() - started > budgetMs) break;
    const claimed = await adminDb.runTransaction(async (tx: Transaction) => {
      const cur = await tx.get(doc.ref);
      if (!cur.exists || (cur.get("nextAttemptAt") as Timestamp).toMillis() > Date.now()) return null;
      tx.update(doc.ref, { nextAttemptAt: Timestamp.fromMillis(Date.now() + 120_000) });
      return cur.data() as { formId: string; responseId: string; attempts: number };
    });
    if (!claimed) continue;
    tried++;
    await attempt(claimed.formId, claimed.responseId, { attempts: claimed.attempts, fromQueue: true }).catch((err) =>
      console.error("[checkin] retry failed:", err),
    );
  }
  return { due: due.size, tried };
}

/* ---------- "Send test guest" ---------- */

export async function sendTest(formId: string) {
  const s = await readStored(formId);
  if (!s.address || !s.key) throw new CheckinError(400, "Save the Check-in address and key first.");
  if (Date.now() - s.lastTestAt < 10_000) throw new CheckinError(429, "Please wait a few seconds before sending another test.");
  await settingsRef(formId).set({ lastTestAt: Date.now() }, { merge: true });

  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const outcome = await post(s.address, s.key, {
    name: "Test Guest",
    email: `test.${stamp}@example.com`,
    answers: [{ question: "Sent from", answer: "EventFlow Forms test button" }],
    submissionId: `test-${stamp}`,
  });

  if (outcome.kind === "sent" || outcome.kind === "duplicate") {
    if (s.attention || s.warning) await clearNotices(formId).catch(() => {});
    return { ok: true, message: "Connected. A test guest was registered in Check-in.", code: outcome.code, ticketUrl: outcome.ticketUrl };
  }
  if (outcome.kind === "final" && outcome.notice) await setNotice(formId, outcome.notice, outcome.errorCode, outcome.reason).catch(() => {});
  return { ok: false, message: reasonOf(outcome), code: "", ticketUrl: "" };
}

/* ---------- what the Responses tab shows ---------- */

export async function listDeliveries(formId: string): Promise<{ enabled: boolean; items: Delivery[] }> {
  const [s, snap] = await Promise.all([
    readStored(formId),
    adminDb.collection("forms").doc(formId).collection("checkin_deliveries").orderBy("updatedAt", "desc").limit(300).get(),
  ]);
  const items: Delivery[] = snap.docs.map((d: QueryDocumentSnapshot) => ({
    responseId: d.id,
    status: (["sent", "duplicate", "retrying", "failed"].includes(d.get("status")) ? d.get("status") : "failed") as DeliveryStatus,
    reason: str(d.get("reason"), 400),
    attempts: Number(d.get("attempts") ?? 0),
    code: str(d.get("code"), 40),
    ticketUrl: str(d.get("ticketUrl"), 500),
    registrationStatus: str(d.get("registrationStatus"), 20),
    updatedAt: (d.get("updatedAt")?.toDate?.() ?? new Date()).toISOString(),
  }));
  // The column is shown while the integration is on, and also if there is history to look at.
  return { enabled: s.enabled || items.length > 0, items };
}

export { EMPTY_MAPPING };