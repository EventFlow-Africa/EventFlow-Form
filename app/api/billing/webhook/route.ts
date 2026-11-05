import { NextResponse } from "next/server";
import { fulfillPayment } from "@/lib/billing-store";
import { isValidWebhook } from "@/lib/paystack";

/** Paystack calls this when a payment succeeds, even if the person closed the page. Public, but signed. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!isValidWebhook(raw, request.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  try {
    const event = JSON.parse(raw) as { event?: string; data?: { reference?: string } };
    const reference = event.data?.reference;
    if (event.event === "charge.success" && typeof reference === "string" && reference.startsWith("ef_")) {
      await fulfillPayment(reference);
    }
  } catch (err) {
    // A 500 makes Paystack try again later, which is what we want if something was briefly down.
    console.error("[paystack webhook]", err);
    return NextResponse.json({ error: "Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}