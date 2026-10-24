import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { removeAdmin, updateAdmin } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function PUT(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const auth = await authorizeAdmin(request, "super_admin");
  if ("error" in auth) return auth.error;
  try {
    const { uid } = await params;
    const body = await readBody(request);
    await updateAdmin(auth.admin, uid, body.role, body.status, body.reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't update this admin. Please try again.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const auth = await authorizeAdmin(request, "super_admin");
  if ("error" in auth) return auth.error;
  try {
    const { uid } = await params;
    const body = await readBody(request);
    await removeAdmin(auth.admin, uid, body.reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't remove this admin. Please try again.");
  }
}