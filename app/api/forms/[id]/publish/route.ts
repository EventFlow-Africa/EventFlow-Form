import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, publishOwnedForm, unpublishOwnedForm } from "@/lib/forms-store";

function fail(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[forms] publish failed:", err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;
  try {
    return NextResponse.json(await publishOwnedForm(auth.workspaceId, (await params).id));
  } catch (err) {
    return fail(err);
  }
}

/** Unpublish (back to draft). */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;
  try {
    await unpublishOwnedForm(auth.workspaceId, (await params).id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}