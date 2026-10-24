import { NextResponse } from "next/server";
import { after } from "next/server";
import { failure } from "@/lib/api-auth";
import { adminAuth } from "@/lib/firebase-admin";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { isSameSite } from "@/lib/same-site";
import { sendTransactional } from "@/lib/transactional";

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const GENERIC = { ok: true, message: "If an account exists for that email, we've sent instructions to it." };

/**
 * "Forgot password". Always answers the same way, whether or not the address has an account,
 * and does the lookup and the sending AFTER answering so the response time gives nothing away either.
 */
export async function POST(request: Request) {
  if (!isSameSite(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });

  let body: { email?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    // These apply to every address alike, so they reveal nothing about who has an account.
    await rateLimit("reset-email", email, 3, 3600, "Too many reset requests for this address. Please try again in an hour.");
    await rateLimit("reset-ip", clientIp(request), 10, 3600, "Too many reset requests. Please try again later.");
  } catch (err) {
    return failure(err, "Please try again later.");
  }

  after(async () => {
    try {
      let user;
      try {
        user = await adminAuth.getUserByEmail(email);
      } catch (err) {
        if ((err as { code?: string }).code === "auth/user-not-found") return; // nothing to send, and nothing to reveal
        throw err;
      }
      if (user.disabled || !user.email) return;
      const name = user.displayName ?? "";

      if (user.providerData.some((p) => p.providerId === "password")) {
        const link = await adminAuth.generatePasswordResetLink(user.email);
        const code = new URL(link).searchParams.get("oobCode");
        if (!code) throw new Error("Firebase returned no code.");
        await sendTransactional({
          template: "passwordReset",
          to: user.email,
          data: { name, url: `${appUrl()}/reset-password?code=${encodeURIComponent(code)}` },
        });
      } else {
        await sendTransactional({ template: "googleSignInHint", to: user.email, data: { name } });
      }
    } catch (err) {
      console.error("[password-reset] couldn't send:", err instanceof Error ? err.message : err);
    }
  });

  return NextResponse.json(GENERIC);
}