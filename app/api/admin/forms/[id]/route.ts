import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { deleteFormAsAdmin } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeAdmin(request, "super_admin");
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const body = await readBody(request);
    await deleteFormAsAdmin(auth.admin, id, body.reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't delete this form. Please try again.");
  }
}