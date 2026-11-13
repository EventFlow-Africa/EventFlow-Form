import { NextResponse } from "next/server";
import { checkEmail } from "@/lib/email-check";
import { HttpError } from "@/lib/forms-store";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { isSameSite } from "@/lib/same-site";

// No `export const runtime / dynamic` here: cacheComponents is enabled.

/** Is this email address real? Used by the sign-up page before an account is made. Public, so it is rate limited. */
export async function POST(request: Request) {
  if (!isSameSite(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });

  let email = "";
  try {
    const body = (await request.json()) as { email?: unknown };
    email = typeof body.email === "string" ? body.email.slice(0, 300) : "";
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    // 30 checks per 10 minutes per visitor. If the limiter itself fails, the check still runs.
    await rateLimit("check-email", clientIp(request), 30, 600, "Too many attempts. Please wait a few minutes and try again.").catch((err) => {
      if (err instanceof HttpError) throw err;
    });
    return NextResponse.json(await checkEmail(email));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[check-email]", err);
    // Never stop someone signing up because of our own trouble.
    return NextResponse.json({ ok: true });
  }
}