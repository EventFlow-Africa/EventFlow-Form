import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, getOwnedForm } from "@/lib/forms-store";
import { CheckinError, getPublicSettings, sendTest } from "@/lib/checkin";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

/** Sends one fake guest ("Test Guest") to Check-in. This creates a REAL registration there. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const snap = await getOwnedForm(auth.workspaceId, id);
    if (!snap) throw new HttpError(404, "That form wasn't found.");
    const result = await sendTest(snap.id);
    return NextResponse.json({ ...result, settings: await getPublicSettings(snap.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof HttpError || err instanceof CheckinError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[checkin] test:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}