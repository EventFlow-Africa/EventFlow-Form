import { NextResponse } from "next/server";
import { processDueEmails } from "@/lib/email-queue";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

/**
 * Sends the emails that are due: follow-ups in an email sequence, and any email that had to wait to be retried.
 * Something must call this every few minutes (see the setup notes), otherwise follow-ups are never sent.
 * Protected by CRON_SECRET: send it as the header  Authorization: Bearer <CRON_SECRET>.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    const t0 = Date.now();
    // Up to 40 emails per run (they are spaced out so the email provider never rate-limits us).
    const result = await processDueEmails(40);
    console.log(`[cron emails] sent ${result.sent}, failed ${result.failed} in ${Date.now() - t0} ms`);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[cron emails]", err);
    return NextResponse.json({ error: "Failed." }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;