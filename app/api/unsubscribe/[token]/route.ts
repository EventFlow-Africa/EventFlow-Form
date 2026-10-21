import { NextResponse } from "next/server";
import { unsubscribeByToken } from "@/lib/email-queue";

export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const ok = await unsubscribeByToken((await params).token);
    return ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "This link isn't valid." }, { status: 404 });
  } catch (err) {
    console.error("[unsubscribe] failed:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}