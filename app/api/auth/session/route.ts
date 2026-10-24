import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { clientIp } from "@/lib/rate-limit";
import { attachReferral, readReferralCookie } from "@/lib/referrals";
import { getPlatformSettings } from "@/lib/platform-settings";

// Firebase Hosting only forwards a cookie named "__session", so use that name.
const COOKIE = "__session";
const MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000; // 5 days

/** Called right after the browser signs in. Verifies the sign-in, sets the cookie, creates the profile. */
export async function POST(request: Request) {
    let body: { idToken?: unknown; name?: unknown; noCreate?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (typeof body.idToken !== "string" || !body.idToken) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  let stage = "verifying the sign-in";
  try {
    const decoded = await adminAuth.verifyIdToken(body.idToken);

    // Only accept a sign-in that just happened.
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
      return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    }

    stage = "creating the session cookie";
    const sessionCookie = await adminAuth.createSessionCookie(body.idToken, { expiresIn: MAX_AGE_MS });

    stage = "saving the profile in Firestore";
    const ref = adminDb.collection("users").doc(decoded.uid);
    if (!(await ref.get()).exists) {
      // Admin sign-in never creates a customer account.
      if (body.noCreate === true) {
        return NextResponse.json({ error: "This account doesn't have admin access." }, { status: 403 });
      }
      // An admin can pause new sign-ups from Admin > Settings.
      if (!(await getPlatformSettings()).signupsOpen) {
        return NextResponse.json({ error: "Sign-ups are paused right now." }, { status: 403 });
      }
      const fromBody = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
      const name = (decoded.name as string | undefined) || fromBody || decoded.email?.split("@")[0] || "";
      await ref.set({
        name,
        email: decoded.email ?? "",
        emailLower: (decoded.email ?? "").toLowerCase(),
        plan: "free",
        onboarded: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      // Brand-new account that came through a friend's link: remember who invited them.
      // Never lets a referral problem block the sign-up.
      const code = readReferralCookie(request);
      if (code) {
        try {
          await attachReferral({ referredId: decoded.uid, referredEmail: decoded.email ?? "", code, ip: clientIp(request) });
        } catch (e) {
          console.error("[referral] attach failed:", e);
        }
      }
    }

    stage = "setting the cookie";
    (await cookies()).set(COOKIE, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MAX_AGE_MS / 1000,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(`[auth/session] failed while ${stage}:`, err);

    // In development, show the real reason on the page so you can fix it fast.
    const detail =
      process.env.NODE_ENV !== "production" && err instanceof Error
        ? ` (while ${stage}: ${err.message.split("\n")[0].slice(0, 200)})`
        : "";
    const status = stage === "verifying the sign-in" ? 401 : 500;
    return NextResponse.json({ error: `Couldn't start your session. Please try again.${detail}` }, { status });
  }
}

/** Sign out: remove the cookie. */
export async function DELETE() {
  (await cookies()).delete(COOKIE);
  return NextResponse.json({ ok: true });
}