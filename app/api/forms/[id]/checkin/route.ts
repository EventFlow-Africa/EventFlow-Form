import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, getOwnedForm, toFormDoc } from "@/lib/forms-store";
import { CheckinError, getPublicSettings, saveSettings } from "@/lib/checkin";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

const fail = (err: unknown) => {
  if (err instanceof HttpError || err instanceof CheckinError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[checkin] settings:", err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
};

/** The Check-in settings of one form. The key is never sent back: only a masked hint like efk_••••a1b2. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "viewer");
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const snap = await getOwnedForm(auth.workspaceId, id);
    if (!snap) throw new HttpError(404, "That form wasn't found.");
    return NextResponse.json({ settings: await getPublicSettings(snap.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return fail(err);
  }
}

/** Saves the settings. Send `key` only when the owner typed a new one; leaving it out keeps the saved key. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;
  if (Number(request.headers.get("content-length") ?? 0) > 5_000) {
    return NextResponse.json({ error: "That request is too large." }, { status: 413 });
  }
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") throw new HttpError(400, "Invalid request.");
    const { id } = await params;
    const snap = await getOwnedForm(auth.workspaceId, id);
    if (!snap) throw new HttpError(404, "That form wasn't found.");
    const form = toFormDoc(snap.id, snap.data() ?? {});
    const settings = await saveSettings(snap.id, form, body as Record<string, unknown>);
    return NextResponse.json({ settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return fail(err);
  }
}