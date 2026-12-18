import { NextResponse } from "next/server";
import { processDueCheckins } from "@/lib/checkin";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

/**
 * Retries the Check-in deliveries that failed for a temporary reason (Check-in was busy or unreachable).
 * Called every 5 minutes by .github/workflows/send-checkin.yml.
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
    const result = await processDueCheckins();
    console.log(`[cron checkin] due ${result.due}, tried ${result.tried} in ${Date.now() - t0} ms`);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[cron checkin]", err);
    return NextResponse.json({ error: "Failed." }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;