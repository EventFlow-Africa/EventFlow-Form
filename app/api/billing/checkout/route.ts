import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { startCheckout } from "@/lib/billing-store";
import { getUserProfile } from "@/lib/user-profile";

/** Start paying for a plan. Owners and admins only. */
export async function POST(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  let body: { plan?: unknown; billing?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    const profile = await getUserProfile(auth.userId);
    const result = await startCheckout({
      workspaceId: auth.workspaceId,
      userId: auth.userId,
      email: profile?.email ?? "",
      planId: typeof body.plan === "string" ? body.plan : "",
      billing: body.billing === "yearly" ? "yearly" : "monthly",
    });
    return NextResponse.json(result);
  } catch (err) {
    return failure(err, "Couldn't start checkout. Please try again.");
  }
}