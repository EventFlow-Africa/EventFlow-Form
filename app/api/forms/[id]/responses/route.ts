import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, deleteOwnedResponses } from "@/lib/forms-store";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;
  try {
    await deleteOwnedResponses(auth.workspaceId, (await params).id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[forms] delete responses failed:", err);
    return NextResponse.json({ error: "Couldn't delete the responses. Please try again." }, { status: 500 });
  }
}