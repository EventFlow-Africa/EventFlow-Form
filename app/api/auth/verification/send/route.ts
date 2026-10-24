import { NextResponse } from "next/server";
import { failure } from "@/lib/api-auth";
import { adminAuth } from "@/lib/firebase-admin";
import { rateLimit, rateLimitRefund } from "@/lib/rate-limit";
import { isSameSite } from "@/lib/same-site";
import { getSession } from "@/lib/session";
import { sendTransactional } from "@/lib/transactional";

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Sends (or re-sends) the "Confirm your email" message to the signed-in person. */
export async function POST(request: Request) {
  if (!isSameSite(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });

  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let limited = false;
  // If the email can't be sent, give the limits back, so a failed try doesn't lock the person out for a minute.
  const giveBack = async () => {
    if (!limited) return;
    await rateLimitRefund("verify-daily", session.uid);
  };

  try {
    const user = await adminAuth.getUser(session.uid);
    if (!user.email) return NextResponse.json({ error: "This account has no email address." }, { status: 400 });
    if (user.emailVerified) return NextResponse.json({ verified: true });

    // No waiting time between emails. Only a high daily ceiling stays, to protect your email quota from abuse.
    // To remove even that, delete the next line (and the rateLimitRefund line above).
    await rateLimit("verify-daily", session.uid, 30, 86_400, "You've asked for too many emails today. Please try again tomorrow.");
    limited = true;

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
      await giveBack();
      return NextResponse.json({ error: "We couldn't send the email right now. Please try again in a minute." }, { status: 502 });
    }
    return NextResponse.json({ sent: true });
  } catch (err) {
    await giveBack();
    return failure(err, "Couldn't send the email. Please try again.");
  }
}