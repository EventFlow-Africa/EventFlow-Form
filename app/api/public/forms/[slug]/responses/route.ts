import { NextResponse } from "next/server";
import { HttpError, saveResponse } from "@/lib/forms-store";
import { checkSubmitLimits, clientIp } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/turnstile";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  // Only our own pages can send responses (this also covers forms embedded on other sites, which load from us).
  const origin = request.headers.get("origin");
  if (origin) {
    let sameSite = false;
    try {
      sameSite = new URL(origin).host === request.headers.get("host");
    } catch {
      /* bad origin header */
    }
    if (!sameSite) return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  }

  if (Number(request.headers.get("content-length") ?? 0) > 100_000) {
    return NextResponse.json({ error: "Your response is too large." }, { status: 413 });
  }

  let body: { answers?: unknown; website?: unknown; turnstileToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // The hidden trap field was filled in: act as if it worked, save nothing.
  if (typeof body.website === "string" && body.website.trim()) {
    return NextResponse.json({ ok: true });
  }

  const { slug } = await params;

  // Security check (Cloudflare Turnstile). Switched off automatically when TURNSTILE_SECRET_KEY isn't set.
  const captcha = await verifyCaptcha(body.turnstileToken, clientIp(request));
  if (captcha !== "ok") {
    return NextResponse.json(
      {
        error:
          captcha === "missing"
            ? "Please complete the security check, then send your response again."
            : "The security check didn't pass. Please try again.",
      },
      { status: 400 },
    );
  }

  // Too many submissions from one visitor in a short time (spam, or someone filling in other people's emails).
  const retryAfter = await checkSubmitLimits(request, slug);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "You're sending responses too quickly. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  try {
    await saveResponse(slug, body.answers);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[responses] couldn't save:", err);
    return NextResponse.json({ error: "Couldn't send your response. Please try again." }, { status: 500 });
  }
}