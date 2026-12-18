import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, getOwnedForm } from "@/lib/forms-store";
import { listDeliveries } from "@/lib/checkin";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

/** The Check-in delivery status of this form's responses (newest 300), for the Responses tab. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "viewer");
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const snap = await getOwnedForm(auth.workspaceId, id);
    if (!snap) throw new HttpError(404, "That form wasn't found.");
    return NextResponse.json(await listDeliveries(snap.id), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[checkin] deliveries:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}