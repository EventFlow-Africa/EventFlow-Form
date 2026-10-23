import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, publishOwnedForm, unpublishOwnedForm } from "@/lib/forms-store";
import { recordFormPublished } from "@/lib/referrals";

function fail(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[forms] publish failed:", err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;
  try {
    const id = (await params).id;
    const result = await publishOwnedForm(auth.workspaceId, id);

    // If this person was invited by a friend, their first publish makes that referral successful.
    // Uses userId (not workspaceId): it only counts when they publish in their OWN workspace.
    try {
      await recordFormPublished(auth.userId, id);
    } catch (e) {
      console.error("[referral] publish check failed:", e);
    }

    return NextResponse.json(result);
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