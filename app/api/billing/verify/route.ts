import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { fulfillPayment } from "@/lib/billing-store";

/** The page the person returns to after Paystack calls this to show the result straight away. */
export async function POST(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  let body: { reference?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  if (!/^ef_[a-f0-9]{24}$/.test(reference)) return NextResponse.json({ error: "Invalid payment." }, { status: 400 });

  try {
    return NextResponse.json({ status: await fulfillPayment(reference, auth.workspaceId) });
  } catch (err) {
    return failure(err, "Couldn't check that payment. Please try again.");
  }
}