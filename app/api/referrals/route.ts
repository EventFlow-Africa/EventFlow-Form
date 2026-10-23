import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { getReferralSummary } from "@/lib/referrals";

/** The signed-in person's referral link, progress and reward. Always their own data (userId, not workspaceId). */
export async function GET(request: Request) {
  const auth = await authorize(request, "viewer");
  if ("error" in auth) return auth.error;
  try {
    return NextResponse.json(await getReferralSummary(auth.userId), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return failure(err, "Couldn't load your referrals. Please try again.");
  }
}