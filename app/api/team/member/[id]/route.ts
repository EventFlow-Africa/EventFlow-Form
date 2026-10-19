import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { removeMemberFor, setMemberRoleFor } from "@/lib/team-store";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  let body: { role?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    await setMemberRoleFor(auth.workspaceId, auth.userId, (await params).id, typeof body.role === "string" ? body.role : "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't change that role.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    await removeMemberFor(auth.workspaceId, auth.userId, (await params).id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't remove that person.");
  }
}
