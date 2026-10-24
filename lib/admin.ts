import { cache } from "react";
import { connection, NextResponse } from "next/server";
import { notFound, redirect } from "next/navigation";
import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { FieldValue } from "firebase-admin/firestore";
import { getSession, type Session } from "./session";

// NOTE (custom domains): when proxy.ts is added for customer custom domains, it must
// return 404 for /admin and /api/admin on any host that is not the main app host.
// NOTE (rate limiting): Firebase already throttles sign-in attempts. If the host offers
// rate limiting, add it on /admin/login and /api/admin/me too.

export type AdminRole = "super_admin" | "admin";
export type AdminContext = {
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  authTime: number;
};

const RANK: Record<AdminRole, number> = { admin: 0, super_admin: 1 };
export const adminAtLeast = (role: AdminRole, min: AdminRole) => RANK[role] >= RANK[min];

const MAX_AUTH_AGE_SECONDS = 12 * 3600;

/** The signed-in person's admin record, or null. Read fresh on every request. */
export const getAdminContext = cache(async (): Promise<AdminContext | null> => {
  await connection();
  const session = await getSession();
  if (!session) return null;
    const snap = await adminDb.collection("admins").doc(session.uid).get();
  if (!snap.exists || snap.get("status") !== "active") return null;
  const role: AdminRole = snap.get("role") === "super_admin" ? "super_admin" : "admin";
  return {
    uid: session.uid,
    email: session.email,
    name: String(snap.get("name") ?? ""),
    role,
    authTime: session.authTime,
  };
});

const stale = (a: AdminContext) => Date.now() / 1000 - a.authTime > MAX_AUTH_AGE_SECONDS;

/** For admin PAGES. Signed out -> login. Signed in but not admin -> 404. Old sign-in -> re-login. */
export async function requireAdmin(min: AdminRole = "admin"): Promise<AdminContext> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  const admin = await getAdminContext();
  if (!admin || !adminAtLeast(admin.role, min)) notFound();
  if (stale(admin)) redirect("/admin/login?reauth=1");
  return admin;
}

/** For admin API routes. Same-site check, active admin, recent sign-in, minimum role. */
export async function authorizeAdmin(
  request: Request,
  min: AdminRole = "admin",
): Promise<{ admin: AdminContext } | { error: NextResponse }> {
  const origin = request.headers.get("origin");
    if (!origin && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return { error: NextResponse.json({ error: "Request not allowed." }, { status: 403 }) };
  }
  if (origin) {
    let sameSite = false;
    try {
      sameSite = new URL(origin).host === request.headers.get("host");
    } catch {
      /* bad header */
    }
    if (!sameSite) return { error: NextResponse.json({ error: "Request not allowed." }, { status: 403 }) };
  }
  const admin = await getAdminContext();
  if (!admin || !adminAtLeast(admin.role, min)) {
    return { error: NextResponse.json({ error: "You don't have permission to do that." }, { status: 403 }) };
  }
  if (stale(admin)) return { error: NextResponse.json({ error: "Please sign in again." }, { status: 401 }) };
  return { admin };
}

/** Append-only record of everything an admin changes. */
export async function writeAudit(
  admin: AdminContext,
    entry: {
    action: string;
    targetType: string;
    targetId: string;
    summary: string;
    reason?: string;
    /** Small extra facts (for example from/to plan) so other pages don't have to parse the summary. */
    meta?: Record<string, string>;
  },
) {
  await adminDb.collection("admin_audit").add({
    actorId: admin.uid,
    actorEmail: admin.email,
    ...entry,
    reason: entry.reason ?? "",
    at: FieldValue.serverTimestamp(),
  });
}


/** Reads a JSON object body, or throws a safe 400. Call it inside the route's try block. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, "Invalid request.");
}


/**
 * For routes where the person is NOT an admin yet (accepting an invitation):
 * same-site request, signed in, and a recent sign-in. No admin record needed.
 */
export async function authorizeSignedIn(
  request: Request,
): Promise<{ session: Session } | { error: NextResponse }> {
  const origin = request.headers.get("origin");
    if (!origin && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return { error: NextResponse.json({ error: "Request not allowed." }, { status: 403 }) };
  }
  if (origin) {
    let sameSite = false;
    try {
      sameSite = new URL(origin).host === request.headers.get("host");
    } catch {
      /* bad header */
    }
    if (!sameSite) return { error: NextResponse.json({ error: "Request not allowed." }, { status: 403 }) };
  }
  const session = await getSession();
  if (!session || Date.now() / 1000 - session.authTime > MAX_AUTH_AGE_SECONDS) {
    return { error: NextResponse.json({ error: "Please sign in again." }, { status: 401 }) };
  }
  return { session };
}