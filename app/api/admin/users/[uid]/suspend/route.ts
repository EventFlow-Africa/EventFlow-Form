import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { suspendUser } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function POST(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const { uid } = await params;
    const body = await readBody(request);
    await suspendUser(auth.admin, uid, body.reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't suspend this account. Please try again.");
  }
}