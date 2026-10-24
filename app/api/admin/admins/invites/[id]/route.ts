import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin";
import { revokeAdminInvite } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    await revokeAdminInvite(auth.admin, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't revoke the invitation. Please try again.");
  }
}