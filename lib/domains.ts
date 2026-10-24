/*
  Custom domains: storage, limits and the calls to Vercel.   Place at: lib/domains.ts
  Needs: VERCEL_API_TOKEN, VERCEL_PROJECT_ID, and VERCEL_TEAM_ID (only if the project belongs to a team).
  A domain's document id is the hostname itself, so two workspaces can never claim the same address.
*/

import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { checkHostname, normalizeHostname } from "./domain-host";
import type { DnsRecord, DomainItem, DomainsInfo, DomainStatus } from "./domain-types";
import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { planOf, requireCustomDomains } from "./plan-guard";
import { hasCustomDomains } from "./plans";
import { rateLimit } from "./rate-limit";

const col = adminDb.collection("domains");

/** How many domains each plan may connect. Plans not listed here (Free, Builder) get none. */
export const DOMAIN_LIMITS: Record<string, number> = { creator: 1, influencer: 3 };
export const domainLimitFor = (planId: string) => (hasCustomDomains(planId) ? (DOMAIN_LIMITS[planId] ?? 1) : 0);

const WAITING_DNS = "Waiting for your DNS to point to us. This can take from a few minutes to a few hours.";

/* ---------- Vercel ---------- */

type VercelResult = { status: number; data: Record<string, unknown> };

function vercelConfig() {
  const token = process.env.VERCEL_API_TOKEN;
  const project = process.env.VERCEL_PROJECT_ID;
  if (!token || !project) throw new HttpError(503, "Custom domains aren't available right now. Please contact support.");
  return { token, project, team: process.env.VERCEL_TEAM_ID };
}

async function vercel(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<VercelResult> {
  const { token, team } = vercelConfig();
  const url = `https://api.vercel.com${path}${team ? `${path.includes("?") ? "&" : "?"}teamId=${encodeURIComponent(team)}` : ""}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new HttpError(502, "We couldn't reach our hosting provider. Please try again in a moment.");
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

const errorText = (d: Record<string, unknown>) => String((d.error as { message?: string } | undefined)?.message ?? "");

/** Turns a Vercel failure into a message that is safe to show (details go to the server log). */
function vercelFailure(r: VercelResult, what: string): HttpError {
  console.error(`[domains] ${what} failed:`, r.status, errorText(r.data).slice(0, 300));
  if (r.status === 429) return new HttpError(503, "We're busy right now. Please try again in a minute.");
  if (r.status === 409) return new HttpError(409, "That address is already connected somewhere else. If it's yours, remove it there first.");
  if (r.status === 403) return new HttpError(403, "We couldn't connect that address. Make sure it's yours, or contact support.");
  if (r.status === 400) return new HttpError(400, "We couldn't connect that address. Check it and try again.");
  return new HttpError(502, "Something went wrong with our hosting provider. Please try again.");
}

type ProjectDomain = { verified: boolean; verification: { type: string; domain: string; value: string }[] };

const readProjectDomain = (d: Record<string, unknown>): ProjectDomain => ({
  verified: d.verified === true,
  verification: Array.isArray(d.verification)
    ? (d.verification as Array<Record<string, unknown>>)
        .filter((v) => typeof v.domain === "string" && typeof v.value === "string")
        .map((v) => ({ type: String(v.type ?? "TXT"), domain: String(v.domain), value: String(v.value) }))
    : [],
});

/** Where the customer's address must point. Always the value Vercel gives us (it can change). */
async function recommendedCname(host: string): Promise<{ cname: string | null; misconfigured: boolean }> {
  const { project } = vercelConfig();
  const r = await vercel("GET", `/v6/domains/${encodeURIComponent(host)}/config?projectIdOrName=${encodeURIComponent(project)}`);
  if (r.status !== 200) return { cname: null, misconfigured: true };
  const list = Array.isArray(r.data.recommendedCNAME) ? (r.data.recommendedCNAME as Array<{ rank?: number; value?: string }>) : [];
  const best = [...list].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))[0];
  return { cname: best?.value ? best.value.replace(/\.$/, "") : null, misconfigured: r.data.misconfigured !== false };
}

/* ---------- turning stored data into what the page shows ---------- */

const iso = (t: unknown) => (t && typeof (t as Timestamp).toDate === "function" ? (t as Timestamp).toDate().toISOString() : "");

function describe(host: string, d: DocumentData, allowed: boolean): DomainItem {
  const records: DnsRecord[] = [];
  for (const v of (d.verification as Array<{ domain: string; value: string }> | undefined) ?? []) {
    records.push({ type: "TXT", name: v.domain, value: v.value });
  }
  if (typeof d.cname === "string" && d.cname) records.push({ type: "CNAME", name: host, value: d.cname });

  let status = (d.status as DomainStatus) ?? "pending";
  let message = typeof d.message === "string" ? d.message : "";
  if (!allowed) {
    status = "paused";
    message = "Paused: your plan no longer includes custom domains. Upgrade to turn it back on.";
  }
  return { host, status, records, message, createdAt: iso(d.createdAt) };
}

export async function listDomains(workspaceId: string): Promise<DomainsInfo> {
  const planId = await planOf(workspaceId);
  const allowed = hasCustomDomains(planId);
  const snap = await col.where("workspaceId", "==", workspaceId).limit(50).get();
  const domains = snap.docs
    .map((s) => describe(s.id, s.data(), allowed))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { allowed, limit: domainLimitFor(planId), used: domains.length, domains };
}

/* ---------- add ---------- */

export async function addDomainFor(workspaceId: string, raw: string): Promise<DomainItem> {
  await requireCustomDomains(workspaceId);
  await rateLimit("domain-add", workspaceId, 10, 3600, "You've added too many domains in the last hour. Please try again later.");

  const host = normalizeHostname(raw);
  const problem = checkHostname(host);
  if (problem) throw new HttpError(400, problem);

  const planId = await planOf(workspaceId);
  const limit = domainLimitFor(planId);
  const used = (await col.where("workspaceId", "==", workspaceId).count().get()).data().count;
  if (used >= limit) {
    throw new HttpError(
      403,
      planId === "influencer"
        ? `Your plan includes ${limit} custom domains. Remove one to add another.`
        : `Your ${planId === "creator" ? "Creator " : ""}plan includes ${limit} custom ${limit === 1 ? "domain" : "domains"}. Remove it, or upgrade to add more.`,
    );
  }

  // Claim the address first. If someone else already has it, this fails and nothing else happens.
  try {
    await col.doc(host).create({ workspaceId, status: "pending", message: "", createdAt: FieldValue.serverTimestamp() });
  } catch (err) {
    if ((err as { code?: number }).code === 6 || /already exists/i.test(String((err as Error)?.message))) {
      const existing = await col.doc(host).get();
      throw new HttpError(
        409,
        existing.get("workspaceId") === workspaceId ? "You've already added that address." : "That address is already connected to another account.",
      );
    }
    throw err;
  }

  try {
    const { project } = vercelConfig();
    let r = await vercel("POST", `/v10/projects/${encodeURIComponent(project)}/domains`, { name: host });
    if (r.status === 400 && /already exists/i.test(errorText(r.data))) {
      // Left over on the hosting project from an earlier attempt: pick it up instead of failing.
      r = await vercel("GET", `/v9/projects/${encodeURIComponent(project)}/domains/${encodeURIComponent(host)}`);
    }
    if (r.status !== 200) throw vercelFailure(r, "add");

    const pd = readProjectDomain(r.data);
    const { cname } = await recommendedCname(host);
    const update = {
      status: "pending" as DomainStatus,
      verification: pd.verified ? [] : pd.verification,
      cname,
      message: pd.verified
        ? "Add the DNS record below at your domain provider, then press Check DNS."
        : "Add the DNS records below at your domain provider, then press Check DNS.",
    };
    await col.doc(host).update(update);
    return describe(host, { ...update, createdAt: Timestamp.now() }, true);
  } catch (err) {
    await col.doc(host).delete().catch(() => {}); // free the address again so they can retry
    throw err;
  }
}

/* ---------- check ---------- */

export async function verifyDomainFor(workspaceId: string, rawHost: string): Promise<DomainItem> {
  const host = normalizeHostname(rawHost);
  const ref = col.doc(host);
  const snap = await ref.get();
  if (!snap.exists || snap.get("workspaceId") !== workspaceId) throw new HttpError(404, "That domain wasn't found.");
  await requireCustomDomains(workspaceId);
  await rateLimit("domain-check", workspaceId, 30, 3600, "You've checked too many times. Please wait a while and try again.");

  const { project } = vercelConfig();
  const base = `/v9/projects/${encodeURIComponent(project)}/domains/${encodeURIComponent(host)}`;

  let current = await vercel("GET", base);
  if (current.status === 404) throw new HttpError(404, "That domain isn't connected any more. Remove it and add it again.");
  if (current.status !== 200) throw vercelFailure(current, "read");
  let pd = readProjectDomain(current.data);

  // Step 1: ownership (the TXT record, when Vercel asks for one).
  if (!pd.verified) {
    const v = await vercel("POST", `${base}/verify`);
    if (v.status === 200 && v.data.verified === true) {
      pd = { verified: true, verification: [] };
    } else {
      const update = {
        status: "pending" as DomainStatus,
        verification: pd.verification,
        message: "We can't see the verification record yet. Add the records below exactly as shown, wait a few minutes, then check again.",
      };
      await ref.update(update);
      return describe(host, { ...update, cname: snap.get("cname"), createdAt: snap.get("createdAt") }, true);
    }
  }

  // Step 2: does the address point to us, so a secure certificate can be issued?
  const { cname, misconfigured } = await recommendedCname(host);
  const ready = !misconfigured;
  const update = {
    status: (ready ? "active" : "verifying") as DomainStatus,
    verification: [],
    cname: cname ?? snap.get("cname") ?? null,
    message: ready ? "Connected. Your published forms now open on this address." : WAITING_DNS,
    ...(ready ? { verifiedAt: FieldValue.serverTimestamp() } : {}),
  };
  await ref.update(update);
  return describe(host, { ...update, createdAt: snap.get("createdAt") }, true);
}

/* ---------- remove ---------- */

export async function removeDomainFor(workspaceId: string, rawHost: string): Promise<void> {
  const host = normalizeHostname(rawHost);
  const ref = col.doc(host);
  const snap = await ref.get();
  if (!snap.exists || snap.get("workspaceId") !== workspaceId) throw new HttpError(404, "That domain wasn't found.");

  // Remove it from the hosting project too, so nobody else can claim it through us. Works on any plan.
  const { project } = vercelConfig();
  const r = await vercel("DELETE", `/v9/projects/${encodeURIComponent(project)}/domains/${encodeURIComponent(host)}`);
  if (r.status !== 200 && r.status !== 404) throw vercelFailure(r, "remove");
  await ref.delete();
}

/* ---------- serving a form on a customer's domain ---------- */

/**
 * True when `host` is an ACTIVE domain, its workspace's plan still includes custom domains, and the form
 * with this slug belongs to that same workspace. Anything else gets a normal "not found".
 */
export async function domainServesSlug(rawHost: string, slug: string): Promise<boolean> {
  const host = normalizeHostname(rawHost);
  if (!host) return false;
  const d = await col.doc(host).get();
  if (!d.exists || d.get("status") !== "active") return false;

  const workspaceId = String(d.get("workspaceId") ?? "");
  if (!workspaceId || !hasCustomDomains(await planOf(workspaceId))) return false;

  const form = await adminDb.collection("forms").where("slug", "==", slug).limit(1).get();
  return !form.empty && form.docs[0].get("ownerId") === workspaceId;
}

/** The workspace's first active, allowed custom domain, for showing form links on it. */
export async function activeDomainFor(workspaceId: string): Promise<string | null> {
  if (!hasCustomDomains(await planOf(workspaceId))) return null;
  const snap = await col.where("workspaceId", "==", workspaceId).where("status", "==", "active").limit(1).get();
  return snap.empty ? null : snap.docs[0].id;
}