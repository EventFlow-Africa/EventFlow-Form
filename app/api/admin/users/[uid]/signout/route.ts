import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { signOutUser } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function POST(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const { uid } = await params;
    const body = await readBody(request);
    await signOutUser(auth.admin, uid, body.reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't sign this person out. Please try again.");
  }
}