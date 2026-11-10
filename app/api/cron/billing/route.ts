import { NextResponse } from "next/server";
import { runBillingMaintenance } from "@/lib/billing-store";
import { purgeStaleUploads } from "@/lib/uploads";
import { processDueEmails } from "@/lib/email-queue";

/** Runs once a day (see vercel.json). Sends "plan ending" emails and moves ended plans to Free. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    const billing = await runBillingMaintenance();
    // Also tidy up files that were uploaded but never sent with a response.
    const uploads = await purgeStaleUploads().catch((err) => {
      console.error("[cron uploads]", err);
      return null;
    });
    // A safety net: also send any emails that are due (follow-ups), in case nothing else did today.
    const emails = await processDueEmails(40).catch((err) => {
      console.error("[cron emails]", err);
      return null;
    });
    return NextResponse.json({ billing, uploads, emails });
  } catch (err) {
    console.error("[cron billing]", err);
    return NextResponse.json({ error: "Failed." }, { status: 500 });
  }
}