import { connection } from "next/server";
import type { DocumentData, Query, QueryDocumentSnapshot } from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "./firebase-admin";
import { PLAN_LIMITS, PLAN_PRICES, isPlanId, planOf, type PlanId } from "./admin-plans";
import type { AdminContext } from "./admin";
import { getPlatformSettings } from "./platform-settings";
import type {
  AdminRow, AdminsData, AuditPageData, AuditRow, EmailLogRow, FormRow, FormsPageData, InviteRow,
  OverviewData, PaymentRow, PlanChange, PlansData, SubscriberRow, SystemData, UserDetail, UserRow, UsersPage, SettingsData
} from "@/components/admin/types";
const TZ = "Africa/Lagos"; // how dates are shown to admins
const DAY = 86_400_000;
const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;

/* ---------- small helpers ---------- */

function toDate(v: unknown): Date | null {
  if (!v) return null;
  if (v instanceof Timestamp) return v.toDate();
  if (v instanceof Date) return v;
  if (typeof v === "number") return new Date(v);
  if (typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}
const fmtDate = (v: unknown) =>
  toDate(v)?.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }) ?? "—";
const fmtDateTime = (d: Date | null) =>
  d?.toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ,
  }) ?? "—";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });

const count = async (q: Query) => (await q.count().get()).data().count;

async function emailsFor(uids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(uids.filter((u) => UID_RE.test(u)))];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const snaps = await adminDb.getAll(...unique.map((u) => adminDb.collection("users").doc(u)));
  for (const s of snaps) map.set(s.id, String(s.get("email") ?? ""));
  return map;
}

/* ---------- money and plans that have ended ---------- */

/** Start of this month in Lagos time, as a Date. */
function lagosMonthStart(): Date {
  const ym = new Date().toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 7); // YYYY-MM
  return new Date(`${ym}-01T00:00:00+01:00`);
}

/** Real money received through Paystack (naira). Only payments that were confirmed as paid. */
async function getRevenue() {
  const snap = await adminDb.collection("payments").where("status", "==", "paid").select("amountKobo", "paidAt").get();
  const start = lagosMonthStart().getTime();
  let all = 0, month = 0, monthCount = 0;
  for (const d of snap.docs) {
    const naira = (Number(d.get("amountKobo")) || 0) / 100;
    all += naira;
    const paid = toDate(d.get("paidAt"));
    if (paid && paid.getTime() >= start) { month += naira; monthCount += 1; }
  }
  return { month: Math.round(month), monthCount, all: Math.round(all) };
}

/** Paid plans whose end date has passed but that the daily job has not moved to Free yet. */
async function endedByPlan(): Promise<Record<PlanId, number>> {
  const out: Record<PlanId, number> = { free: 0, builder: 0, creator: 0, influencer: 0 };
  const snap = await adminDb
    .collection("users")
    .where("planExpiresAt", "<", Timestamp.now())
    .select("plan")
    .limit(5000)
    .get();
  for (const d of snap.docs) {
    const p = planOf(d.get("plan"));
    if (p !== "free") out[p] += 1;
  }
  return out;
}

/* ---------- overview ---------- */

export async function getOverview(): Promise<OverviewData> {
  await connection();
  const now = Date.now();
  const t7 = Timestamp.fromMillis(now - 7 * DAY);
  const t30 = Timestamp.fromMillis(now - 30 * DAY);
  const month = new Date(now).toISOString().slice(0, 7); // assumes UTC keys
  const today = new Date(now).toISOString().slice(0, 10);

  const users = adminDb.collection("users");
  const forms = adminDb.collection("forms");
  const emailLog = adminDb.collection("email_log");

  const [
    totalUsers, new7, new30, builder, creator, influencer,
    totalForms, publishedForms, queued, sent7, failed7, suspended,
    usageSnap, aiSnap, signupSnap, latestSignupSnap, latestFormSnap,
    revenue, ended,
  ] = await Promise.all([
    count(users),
    count(users.where("createdAt", ">=", t7)),
    count(users.where("createdAt", ">=", t30)),
    count(users.where("plan", "==", "builder")),
    count(users.where("plan", "==", "creator")),
    count(users.where("plan", "==", "influencer")),
    count(forms),
    count(forms.where("status", "==", "published")),
    count(adminDb.collection("email_queue")),
    count(emailLog.where("status", "==", "sent").where("at", ">=", t7)),
    count(emailLog.where("status", "==", "failed").where("at", ">=", t7)),
    count(users.where("suspended", "==", true)),
    adminDb.collection("usage").select("submissions").get(),
    adminDb.collection("ai_usage").select("messages").get(),
    users.where("createdAt", ">=", t30).select("createdAt").limit(5000).get(),
    users.orderBy("createdAt", "desc").limit(10).get(),
    forms.where("status", "==", "published").orderBy("publishedAt", "desc").limit(10).get(),
    getRevenue(),
    endedByPlan(),
  ]);

  // People whose paid plan has ended count as Free, the same as in the customer app.
  const activeBuilder = Math.max(0, builder - ended.builder);
  const activeCreator = Math.max(0, creator - ended.creator);
  const activeInfluencer = Math.max(0, influencer - ended.influencer);
  const workspacesByPlan: Record<PlanId, number> = {
    free: Math.max(0, totalUsers - activeBuilder - activeCreator - activeInfluencer),
    builder: activeBuilder, creator: activeCreator, influencer: activeInfluencer,
  };
  // What the current paying customers add up to per month (a forecast, not money received).
  const estimatedRevenue =
    activeBuilder * PLAN_PRICES.builder + activeCreator * PLAN_PRICES.creator + activeInfluencer * PLAN_PRICES.influencer;

  // Doc ids look like {workspaceId}_{YYYY-MM} and {uid}_{YYYY-MM-DD}; filter by the suffix.
  let responsesThisMonth = 0;
  for (const d of usageSnap.docs) if (d.id.endsWith(`_${month}`)) responsesThisMonth += Number(d.get("submissions") ?? 0);
  let aiMessagesToday = 0;
  for (const d of aiSnap.docs) if (d.id.endsWith(`_${today}`)) aiMessagesToday += Number(d.get("messages") ?? 0);

  // Signups per day, last 30 days (oldest first).
  const buckets = new Map<string, { label: string; value: number }>();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now - i * DAY);
    buckets.set(dayKey(d), { label: dayLabel(d), value: 0 });
  }
  for (const d of signupSnap.docs) {
    const created = toDate(d.get("createdAt"));
    const b = created && buckets.get(dayKey(created));
    if (b) b.value += 1;
  }

  const owners = await emailsFor(latestFormSnap.docs.map((d) => String(d.get("ownerId") ?? "")));

  return {
    totalUsers, newUsers7: new7, newUsers30: new30, workspacesByPlan,
    totalForms, publishedForms, responsesThisMonth, estimatedRevenue, aiMessagesToday,
    revenueThisMonth: revenue.month,
    emailsSent7: sent7, emailsFailed7: failed7, emailsQueued: queued,
    signupsPerDay: [...buckets.values()],
    latestSignups: latestSignupSnap.docs.map((d) => ({
      uid: d.id,
      name: String(d.get("name") ?? ""),
      email: String(d.get("email") ?? ""),
      plan: planOf(d.get("plan")),
      joined: fmtDate(d.get("createdAt")),
    })),
    latestForms: latestFormSnap.docs.map((d) => ({
      id: d.id,
      title: String(d.get("title") ?? "Untitled"),
      ownerEmail: owners.get(String(d.get("ownerId") ?? "")) ?? "",
      publishedAt: fmtDate(d.get("publishedAt")),
    })),
    attention: { failedEmails: failed7, flaggedForms: 0, suspendedUsers: suspended },
  };
}

/* ---------- users list ---------- */

const PAGE = 25;

const encodeCursor = (id: string) => Buffer.from(JSON.stringify({ id })).toString("base64url");
function decodeCursor(c: string): string | null {
  if (!c) return null;
  try {
    const { id } = JSON.parse(Buffer.from(c, "base64url").toString("utf8")) as { id?: unknown };
    return typeof id === "string" && UID_RE.test(id) ? id : null;
  } catch {
    return null;
  }
}

async function toUserRows(docs: QueryDocumentSnapshot<DocumentData>[]): Promise<UserRow[]> {
  const counts = await Promise.all(
    docs.map((d) => count(adminDb.collection("forms").where("ownerId", "==", d.id))),
  );
  return docs.map((d, i) => ({
    uid: d.id,
    name: String(d.get("name") ?? ""),
    email: String(d.get("email") ?? ""),
    plan: planOf(d.get("plan")),
    forms: counts[i],
    joined: fmtDate(d.get("createdAt")),
    suspended: d.get("suspended") === true,
  }));
}

export async function listUsers(f: { q: string; plan: string; status: string; cursor: string }): Promise<UsersPage> {
  await connection();
  const q = f.q.trim().toLowerCase().slice(0, 100);
  const plan = isPlanId(f.plan) ? f.plan : "";
  const status = f.status === "active" || f.status === "suspended" ? f.status : "";
  const filters = { q, plan, status };
  const users = adminDb.collection("users");

  let base: Query = users;
  if (plan) base = base.where("plan", "==", plan);
  if (status === "suspended") base = base.where("suspended", "==", true);
  // A range filter must be the first ordering, so searching sorts by email instead of newest.
  base = q
    ? base.where("emailLower", ">=", q).where("emailLower", "<", q + "\uf8ff").orderBy("emailLower")
    : base.orderBy("createdAt", "desc");

  const cursorId = decodeCursor(f.cursor);
  let after = cursorId ? await users.doc(cursorId).get() : null;
  if (after && !after.exists) after = null;

  // "Active" can't be asked of Firestore (older users have no `suspended` field), so we filter in memory.
  const wantActive = status === "active";
  const batch = wantActive ? 50 : PAGE + 1;
  const picked: QueryDocumentSnapshot<DocumentData>[] = [];
  let more = false;

  for (let round = 0; round < 4; round++) {
    const snap = await (after ? base.startAfter(after) : base).limit(batch).get();
    for (const doc of snap.docs) {
      if (picked.length === PAGE) { more = true; break; }
      if (!wantActive || doc.get("suspended") !== true) picked.push(doc);
    }
    if (picked.length === PAGE) {
      if (!more) more = snap.docs.length === batch;
      break;
    }
    if (snap.docs.length < batch) break;
    after = snap.docs[snap.docs.length - 1];
  }

  // Older users have no emailLower yet: fall back to an exact email match on the first page.
  if (picked.length === 0 && q && !cursorId) {
    const exact = await users.where("email", "==", f.q.trim()).limit(1).get();
    for (const d of exact.docs) {
      if (plan && planOf(d.get("plan")) !== plan) continue;
      if (status === "suspended" && d.get("suspended") !== true) continue;
      if (status === "active" && d.get("suspended") === true) continue;
      picked.push(d);
    }
  }

  return {
    rows: await toUserRows(picked),
    nextCursor: more && picked.length ? encodeCursor(picked[picked.length - 1].id) : null,
    filters,
  };
}

/* ---------- one user ---------- */

export async function getUserDetail(uid: string): Promise<UserDetail | null> {
  await connection();
  if (!UID_RE.test(uid)) return null;
  const users = adminDb.collection("users");
  const snap = await users.doc(uid).get();
  if (!snap.exists) return null;

  const wsId =
    typeof snap.get("workspaceId") === "string" && snap.get("workspaceId") && snap.get("workspaceId") !== uid
      ? (snap.get("workspaceId") as string)
      : uid;
  const isMember = wsId !== uid;
  const month = new Date().toISOString().slice(0, 7);

  const [ownerSnap, authUser, formsCount, usageSnap] = await Promise.all([
    isMember ? users.doc(wsId).get() : Promise.resolve(snap),
    adminAuth.getUser(uid).catch(() => null),
    count(adminDb.collection("forms").where("ownerId", "==", wsId)),
    adminDb.collection("usage").doc(`${wsId}_${month}`).get(),
  ]);

  const plan = planOf(ownerSnap.get("plan"));
  const limits = PLAN_LIMITS[plan];
  const endsAt = toDate(ownerSnap.get("planExpiresAt"));
  const lastSignIn = authUser?.metadata.lastSignInTime ? new Date(authUser.metadata.lastSignInTime) : null;

  return {
    uid,
    name: String(snap.get("name") ?? ""),
    email: String(snap.get("email") ?? authUser?.email ?? ""),
    plan,
    forms: formsCount,
    joined: fmtDate(snap.get("createdAt") ?? authUser?.metadata.creationTime),
    suspended: authUser?.disabled === true || snap.get("suspended") === true,
    workspace: isMember
      ? { kind: "member", ownerEmail: String(ownerSnap.get("email") ?? "another workspace"), ownerUid: wsId }
      : { kind: "owner" },
    planEndsOn: plan !== "free" && endsAt ? fmtDate(endsAt) : "",
    planEnded: plan !== "free" && !!endsAt && endsAt.getTime() < Date.now(),
    usage: { used: Number(usageSnap.get("submissions") ?? 0), limit: limits.submissions },
    formsLimit: limits.forms,
    lastSignIn: lastSignIn ? fmtDateTime(lastSignIn) : "Never",
    planExpires: toDate(ownerSnap.get("planExpiresAt")) ? fmtDate(ownerSnap.get("planExpiresAt")) : null,
  };
}


/* ---------- admins ---------- */

function ago(d: Date | null): string {
  if (!d) return "Never";
  const mins = Math.floor(Math.max(0, Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days} day${days === 1 ? "" : "s"} ago` : fmtDate(d);
}

function inFuture(d: Date): string {
  const mins = Math.max(0, Math.floor((d.getTime() - Date.now()) / 60_000));
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.floor(mins / 60);
  return `in ${hours} hour${hours === 1 ? "" : "s"}`;
}

export async function getAdminsData(me: AdminContext): Promise<AdminsData> {
  await connection();
  const [adminSnap, inviteSnap] = await Promise.all([
    adminDb.collection("admins").get(),
    adminDb.collection("admin_invites").orderBy("createdAt", "desc").limit(100).get(),
  ]);

  const admins: AdminRow[] = adminSnap.docs
    .map((d) => ({
      uid: d.id,
      email: String(d.get("email") ?? ""),
      name: String(d.get("name") ?? ""),
      role: d.get("role") === "super_admin" ? ("super_admin" as const) : ("admin" as const),
      status: d.get("status") === "active" ? ("active" as const) : ("disabled" as const),
      lastSeen: ago(toDate(d.get("lastSeenAt"))),
    }))
    .sort((a, b) => (a.role === b.role ? a.email.localeCompare(b.email) : a.role === "super_admin" ? -1 : 1));

  const now = Date.now();
  const invites: InviteRow[] = [];
  for (const d of inviteSnap.docs) {
    const expires = toDate(d.get("expiresAt"));
    if (!expires || expires.getTime() <= now) continue; // expired: not pending any more
    invites.push({
      id: d.id,
      email: String(d.get("email") ?? ""),
      role: d.get("role") === "super_admin" ? "super_admin" : "admin",
      invitedBy: String(d.get("invitedByEmail") ?? ""),
      expires: inFuture(expires),
    });
  }

  return { me: { uid: me.uid, role: me.role }, admins, invites };
}

/* ---------- audit log ---------- */

type AuditFilters = { actor: string; action: string; from: string; to: string };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ACTION_RE = /^[a-z]+(\.[a-z]+)*$/;

/** Start of a day in Lagos time (UTC+1, no daylight saving), or null if the date is invalid. */
function lagosDayStart(s: string): number | null {
  if (!DATE_RE.test(s)) return null;
  const ms = new Date(`${s}T00:00:00+01:00`).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function cleanAuditFilters(f: AuditFilters): AuditFilters {
  return {
    actor: f.actor.trim().toLowerCase().slice(0, 200),
    action: ACTION_RE.test(f.action) ? f.action : "",
    from: lagosDayStart(f.from) === null ? "" : f.from,
    to: lagosDayStart(f.to) === null ? "" : f.to,
  };
}

function auditQuery(f: AuditFilters): Query {
  let q: Query = adminDb.collection("admin_audit");
  if (f.actor) q = q.where("actorEmail", "==", f.actor);
  if (f.action) q = q.where("action", "==", f.action);
  const from = lagosDayStart(f.from);
  const to = lagosDayStart(f.to);
  if (from !== null) q = q.where("at", ">=", Timestamp.fromMillis(from));
  if (to !== null) q = q.where("at", "<", Timestamp.fromMillis(to + DAY)); // "to" is inclusive
  return q.orderBy("at", "desc");
}

const toAuditRow = (d: QueryDocumentSnapshot<DocumentData>): AuditRow => ({
  id: d.id,
  at: fmtDateTime(toDate(d.get("at"))),
  actorEmail: String(d.get("actorEmail") ?? ""),
  action: String(d.get("action") ?? ""),
  targetType: String(d.get("targetType") ?? ""),
  targetId: String(d.get("targetId") ?? ""),
  summary: String(d.get("summary") ?? ""),
  reason: String(d.get("reason") ?? ""),
});

export async function listAudit(f: AuditFilters & { cursor: string }): Promise<AuditPageData> {
  await connection();
  const filters = cleanAuditFilters(f);
  let q = auditQuery(filters);

  const cursorId = decodeCursor(f.cursor);
  if (cursorId) {
    const after = await adminDb.collection("admin_audit").doc(cursorId).get();
    if (after.exists) q = q.startAfter(after);
  }

  const snap = await q.limit(PAGE + 1).get();
  const docs = snap.docs.slice(0, PAGE);
  return {
    rows: docs.map(toAuditRow),
    nextCursor: snap.docs.length > PAGE ? encodeCursor(docs[docs.length - 1].id) : null,
    filters,
  };
}

/** CSV of up to 5,000 matching rows. Cells that start with = + - @ are neutralised for spreadsheets. */
export async function exportAuditCsv(f: AuditFilters): Promise<string> {
  await connection();
  const snap = await auditQuery(cleanAuditFilters(f)).limit(5000).get();
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [["when (UTC)", "actor", "action", "target type", "target id", "summary", "reason"].map(cell).join(",")];
  for (const d of snap.docs) {
    lines.push(
      [
        toDate(d.get("at"))?.toISOString() ?? "",
        String(d.get("actorEmail") ?? ""),
        String(d.get("action") ?? ""),
        String(d.get("targetType") ?? ""),
        String(d.get("targetId") ?? ""),
        String(d.get("summary") ?? ""),
        String(d.get("reason") ?? ""),
      ]
        .map(cell)
        .join(","),
    );
  }
  return lines.join("\n");
}



/* ---------- forms ---------- */

export async function listForms(f: { q: string; status: string; cursor: string }): Promise<FormsPageData> {
  await connection();
  const q = f.q.trim().toLowerCase().slice(0, 100);
  const status = f.status === "published" || f.status === "draft" ? f.status : "";
  const filters = { q, status };
  const forms = adminDb.collection("forms");

  let base: Query = forms;
  if (status) base = base.where("status", "==", status);
  // A range filter must be the first ordering, so searching sorts by slug instead of newest.
  base = q
    ? base.where("slug", ">=", q).where("slug", "<", q + "\uf8ff").orderBy("slug")
    : base.orderBy("createdAt", "desc");

  const cursorId = decodeCursor(f.cursor);
  if (cursorId) {
    const after = await forms.doc(cursorId).get();
    if (after.exists) base = base.startAfter(after);
  }

  const snap = await base.limit(PAGE + 1).get();
  let docs = snap.docs.slice(0, PAGE);
  const more = snap.docs.length > PAGE;

  // No slug match: try an exact title (first page only).
  if (docs.length === 0 && q && !cursorId) {
    const exact = await forms.where("title", "==", f.q.trim()).limit(PAGE).get();
    docs = exact.docs.filter((d) => !status || d.get("status") === status);
  }

  const owners = await emailsFor(docs.map((d) => String(d.get("ownerId") ?? "")));
  const rows: FormRow[] = docs.map((d) => ({
    id: d.id,
    title: String(d.get("title") ?? "Untitled"),
    slug: String(d.get("slug") ?? ""),
    ownerEmail: owners.get(String(d.get("ownerId") ?? "")) ?? "",
    status: d.get("status") === "published" ? "published" : "draft",
    responses: Number(d.get("responseCount") ?? 0),
    created: fmtDate(d.get("createdAt")),
  }));

  return { rows, nextCursor: more && docs.length ? encodeCursor(docs[docs.length - 1].id) : null, filters };
}

/* ---------- plans ---------- */

export async function getPlansData(): Promise<PlansData> {
  await connection();
  const users = adminDb.collection("users");
  const [total, paidSnap, changeSnap, paySnap, revenue] = await Promise.all([
    count(users),
    users.where("plan", "!=", "free").limit(1000).get(),
    adminDb.collection("admin_audit").where("action", "==", "plan.change").orderBy("at", "desc").limit(50).get(),
    adminDb.collection("payments").orderBy("createdAt", "desc").limit(50).get(),
    getRevenue(),
  ]);

  const now = Date.now();
  const usersByPlan: Record<PlanId, number> = { free: 0, builder: 0, creator: 0, influencer: 0 };
  const subscribers: (SubscriberRow & { _sort: number })[] = [];
  for (const d of paidSnap.docs) {
    const plan = planOf(d.get("plan"));
    if (plan === "free") continue;
    const ends = toDate(d.get("planExpiresAt"));
    const ended = !!ends && ends.getTime() < now;
    if (!ended) usersByPlan[plan] += 1;
    const scheduled = d.get("scheduledPlan") as { planId?: unknown } | undefined;
    subscribers.push({
      uid: d.id,
      name: String(d.get("name") ?? ""),
      email: String(d.get("email") ?? ""),
      plan,
      billing: d.get("billing") === "yearly" ? "yearly" : d.get("billing") === "monthly" ? "monthly" : "",
      endsOn: ends ? fmtDate(ends) : "",
      ended,
      scheduledTo: scheduled?.planId ? planOf(scheduled.planId) : null,
      _sort: ends ? ends.getTime() : Number.MAX_SAFE_INTEGER,
    });
  }
  usersByPlan.free = Math.max(0, total - usersByPlan.builder - usersByPlan.creator - usersByPlan.influencer);
  subscribers.sort((a, b) => a._sort - b._sort);

  const changes: PlanChange[] = changeSnap.docs.map((d) => ({
    id: d.id,
    at: fmtDateTime(toDate(d.get("at"))),
    actorEmail: String(d.get("actorEmail") ?? ""),
    targetEmail: String(d.get("meta.targetEmail") ?? ""),
    from: planOf(d.get("meta.from")),
    to: planOf(d.get("meta.to")),
    endsOn: String(d.get("meta.endsOn") ?? ""),
    reason: String(d.get("reason") ?? ""),
  }));

  const payments: PaymentRow[] = paySnap.docs.map((d) => ({
    reference: d.id,
    email: String(d.get("email") ?? ""),
    plan: planOf(d.get("planId")),
    billing: d.get("billing") === "yearly" ? "yearly" : "monthly",
    amount: Math.round((Number(d.get("amountKobo")) || 0) / 100),
    discountPercent: Number(d.get("discountPercent")) || 0,
    status: String(d.get("status") ?? "pending"),
    date: fmtDate(d.get("paidAt") ?? d.get("createdAt")),
  }));

  return {
    prices: PLAN_PRICES,
    usersByPlan,
    revenueThisMonth: revenue.month,
    paymentsThisMonth: revenue.monthCount,
    revenueAllTime: revenue.all,
    payments,
    subscribers: subscribers.map(({ _sort, ...row }) => row),
    changes,
  };
}

/* ---------- system ---------- */

export async function getSystemData(): Promise<SystemData> {
  await connection();
  const now = Timestamp.now();
  const today = new Date().toISOString().slice(0, 10); // ai_usage ids use UTC dates

  const [queueSize, dueSnap, logSnap, suppressions, aiSnap, settings, cron] = await Promise.all([
    count(adminDb.collection("email_queue")),
    adminDb.collection("email_queue").where("sendAt", "<=", now).orderBy("sendAt", "asc").limit(1).get(),
    adminDb.collection("email_log").orderBy("at", "desc").limit(50).get(),
    count(adminDb.collection("email_suppressions")),
    adminDb.collection("ai_usage").select("messages").get(),
    adminDb.collection("platform_settings").doc("global").get(),
    adminDb.collection("platform_status").doc("cron").get(),
  ]);

  const emailLog: EmailLogRow[] = logSnap.docs.map((d) => ({
    id: d.id,
    at: fmtDateTime(toDate(d.get("at"))),
    to: String(d.get("to") ?? ""),
    subject: String(d.get("subject") ?? "").slice(0, 150),
    kind: String(d.get("kind") ?? ""),
    status: d.get("status") === "failed" ? "failed" : "sent",
    error: String(d.get("error") ?? "").slice(0, 200),
  }));

  // ai_usage ids look like {uid}_{YYYY-MM-DD}.
  const suffix = `_${today}`;
  const top = aiSnap.docs
    .filter((d) => d.id.endsWith(suffix))
    .map((d) => ({ uid: d.id.slice(0, -suffix.length), messages: Number(d.get("messages") ?? 0) }))
    .sort((a, b) => b.messages - a.messages)
    .slice(0, 10);
  const emails = await emailsFor(top.map((t) => t.uid));

  const limit = Number(settings.get("aiDailyLimit"));
  return {
    queue: { size: queueSize, oldestDue: dueSnap.empty ? null : ago(toDate(dueSnap.docs[0].get("sendAt"))) },
    emailLog,
    suppressions,
    aiDailyLimit: Number.isFinite(limit) && limit > 0 ? limit : 40,
    aiTop: top.map((t) => ({ email: emails.get(t.uid) || t.uid, messages: t.messages })),
    cron: cron.exists
      ? {
          lastRunAt: ago(toDate(cron.get("lastRunAt"))),
          sent: Number(cron.get("sent") ?? 0),
          failed: Number(cron.get("failed") ?? 0),
        }
      : { lastRunAt: null, sent: 0, failed: 0 },
  };
}


/* ---------- settings ---------- */

export async function getSettingsData(admin: AdminContext): Promise<SettingsData> {
  await connection();
  const [platform, mine] = await Promise.all([
    getPlatformSettings(),
    adminDb.collection("admin_audit").where("actorId", "==", admin.uid).orderBy("at", "desc").limit(5).get(),
  ]);
  return {
    isSuperAdmin: admin.role === "super_admin",
    profile: { name: admin.name, email: admin.email },
    recent: mine.docs.map(toAuditRow),
    platform,
  };
}