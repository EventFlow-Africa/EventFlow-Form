import { NextResponse } from "next/server";
import { failure } from "@/lib/api-auth";
import { adminAuth } from "@/lib/firebase-admin";
import { rateLimit } from "@/lib/rate-limit";
import { isSameSite } from "@/lib/same-site";
import { getSession } from "@/lib/session";
import { sendTransactional } from "@/lib/transactional";

/** Emails a "your password was changed" notice to the signed-in person, and only to them. */
export async function POST(request: Request) {
  if (!isSameSite(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });

  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  try {
    await rateLimit("pw-changed", session.uid, 3, 3600, "Too many notices. Please try again later.");
    const user = await adminAuth.getUser(session.uid);
    if (!user.email) return NextResponse.json({ ok: true });
    await sendTransactional({ template: "passwordChanged", to: user.email, data: { name: user.displayName ?? "" } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't send the notice.");
  }
}