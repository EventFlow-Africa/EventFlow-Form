import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { revokeInvitationFor } from "@/lib/team-store";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    await revokeInvitationFor(auth.workspaceId, (await params).id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't revoke the invitation.");
  }
}