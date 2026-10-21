import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processDueEmails } from "@/lib/email-queue";

function allowed(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!allowed(request)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  try {
    return NextResponse.json(await processDueEmails(25));
  } catch (err) {
    console.error("[cron] email run failed:", err);
    return NextResponse.json({ error: "Run failed." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}