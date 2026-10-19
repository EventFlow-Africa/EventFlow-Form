import { NextResponse } from "next/server";
import { HttpError, saveResponse } from "@/lib/forms-store";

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

  let body: { answers?: unknown; website?: unknown };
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
  try {
    await saveResponse(slug, body.answers);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[responses] couldn't save:", err);
    return NextResponse.json({ error: "Couldn't send your response. Please try again." }, { status: 500 });
  }
}