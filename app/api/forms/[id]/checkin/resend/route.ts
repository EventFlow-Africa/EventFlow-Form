import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, getOwnedForm } from "@/lib/forms-store";
import { CheckinError, listDeliveries, resend } from "@/lib/checkin";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

/** Sends one failed response to Check-in again, and says how it went. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;
  try {
    const body = (await request.json().catch(() => null)) as { responseId?: unknown } | null;
    const responseId = typeof body?.responseId === "string" ? body.responseId : "";
    if (!/^[A-Za-z0-9]{10,40}$/.test(responseId)) throw new HttpError(400, "Invalid request.");
    const { id } = await params;
    const snap = await getOwnedForm(auth.workspaceId, id);
    if (!snap) throw new HttpError(404, "That form wasn't found.");

    const status = await resend(snap.id, responseId);
    if (status === null) throw new HttpError(400, "Send to Check-in is switched off for this form.");
    const { items } = await listDeliveries(snap.id);
    return NextResponse.json({ status, delivery: items.find((d) => d.responseId === responseId) ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof HttpError || err instanceof CheckinError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[checkin] resend:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}