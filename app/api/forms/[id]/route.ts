import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authorize } from "@/lib/api-auth";
import { sanitizeFormInput } from "@/lib/form-validate";
import { deleteOwnedForm, getOwnedForm } from "@/lib/forms-store";
import { capabilitiesFor } from "@/lib/plans";
import { getUserProfile } from "@/lib/user-profile";

/** Autosave from the editor. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 500_000) {
    return NextResponse.json({ error: "This form is too large to save." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { id } = await params;
  try {
    const owned = await getOwnedForm(auth.workspaceId, id);
    if (!owned) return NextResponse.json({ error: "That form wasn't found." }, { status: 404 });

    // The plan's rules are applied here, so they can't be skipped from the browser.
    const profile = await getUserProfile(auth.workspaceId);
    const clean = sanitizeFormInput(body, capabilitiesFor(profile?.plan ?? "free"));

        // Images only change through the upload endpoints, never through autosave.
    const { logoUrl: _logo, headerImageUrl: _header, backgroundImageUrl: _background, ...rest } = clean;
    await owned.ref.update({ ...rest, updatedAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ updatedAt: new Date().toISOString() });
  } catch (err) {
    console.error("[forms] couldn't save:", err);
    return NextResponse.json({ error: "Couldn't save your changes. Please try again." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  const { id } = await params;
  try {
    const deleted = await deleteOwnedForm(auth.workspaceId, id);
    if (!deleted) return NextResponse.json({ error: "That form wasn't found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[forms] couldn't delete:", err);
    return NextResponse.json({ error: "Couldn't delete the form. Please try again." }, { status: 500 });
  }
}