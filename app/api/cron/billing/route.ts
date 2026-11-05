import { NextResponse } from "next/server";
import { runBillingMaintenance } from "@/lib/billing-store";

/** Runs once a day (see vercel.json). Sends "plan ending" emails and moves ended plans to Free. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    return NextResponse.json(await runBillingMaintenance());
  } catch (err) {
    console.error("[cron billing]", err);
    return NextResponse.json({ error: "Failed." }, { status: 500 });
  }
}