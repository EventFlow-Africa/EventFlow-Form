import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminAuth } from "@/lib/firebase-admin";
import { ADMIN_COOKIE } from "@/lib/admin-session";

const MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000;

function sameSite(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameSite(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  let idToken: unknown;
  try {
    idToken = (await request.json()).idToken;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (typeof idToken !== "string" || !idToken) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
      return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    }
    const cookie = await adminAuth.createSessionCookie(idToken, { expiresIn: MAX_AGE_MS });
    (await cookies()).set(ADMIN_COOKIE, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MAX_AGE_MS / 1000,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Couldn't start your session." }, { status: 401 });
  }
}

export async function DELETE(request: Request) {
  if (!sameSite(request)) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  (await cookies()).delete(ADMIN_COOKIE);
  return NextResponse.json({ ok: true });
}