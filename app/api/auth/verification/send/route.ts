import { NextResponse } from "next/server";
import { failure } from "@/lib/api-auth";
import { adminAuth } from "@/lib/firebase-admin";
import { rateLimit } from "@/lib/rate-limit";
import { isSameSite } from "@/lib/same-site";
import { getSession } from "@/lib/session";
import { sendTransactional } from "@/lib/transactional";

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Sends (or re-sends) the "Confirm your email" message to the signed-in person. */
export async function POST(request: Request) {
  if (!isSameSite(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });

  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  try {
    const user = await adminAuth.getUser(session.uid);
    if (!user.email) return NextResponse.json({ error: "This account has no email address." }, { status: 400 });
    if (user.emailVerified) return NextResponse.json({ verified: true });

    await rateLimit("verify-cooldown", session.uid, 1, 60, "Please wait a minute before asking for another email.");
    await rateLimit("verify-daily", session.uid, 5, 86_400, "You've asked for too many emails today. Please try again tomorrow.");

    // The code comes from Firebase, but only the code goes into OUR link and our page.
    const link = await adminAuth.generateEmailVerificationLink(user.email);
    const code = new URL(link).searchParams.get("oobCode");
    if (!code) throw new Error("Firebase returned no code.");
    const url = `${appUrl()}/verify-email/confirm?code=${encodeURIComponent(code)}`;

    const result = await sendTransactional({
      template: "verifyEmail",
      to: user.email,
      data: { name: user.displayName ?? "", url },
    });
    if (result !== "sent") {
      return NextResponse.json({ error: "We couldn't send the email right now. Please try again in a minute." }, { status: 502 });
    }
    return NextResponse.json({ sent: true });
  } catch (err) {
    return failure(err, "Couldn't send the email. Please try again.");
  }
}