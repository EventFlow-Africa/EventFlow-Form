import { createHmac, timingSafeEqual } from "node:crypto";
import { HttpError } from "./forms-store";

const API = "https://api.paystack.co";

function secret(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) {
    console.error("[paystack] PAYSTACK_SECRET_KEY is not set");
    throw new HttpError(503, "Payments aren't set up yet. Please try again later.");
  }
  return key;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" },
      cache: "no-store",
    });
  } catch (err) {
    console.error("[paystack] network error", err);
    throw new HttpError(502, "We couldn't reach the payment provider. Please try again.");
  }
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !body?.status) {
    console.error("[paystack] error", res.status, body?.message);
    throw new HttpError(502, "The payment provider couldn't process that. Please try again.");
  }
  return body.data as T;
}

export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}): Promise<{ authorization_url: string; reference: string }> {
  return call("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }),
  });
}

export type VerifiedTransaction = { status: string; amount: number; currency: string; reference: string };

export async function verifyTransaction(reference: string): Promise<VerifiedTransaction> {
  return call(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Paystack signs every webhook with HMAC-SHA512 of the raw body. */
export function isValidWebhook(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", secret()).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}