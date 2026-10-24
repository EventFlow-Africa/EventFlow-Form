import { NextResponse } from "next/server";
import { authorizeSignedIn, readBody } from "@/lib/admin";
import { acceptAdminInvite } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function POST(request: Request) {
  const auth = await authorizeSignedIn(request);
  if ("error" in auth) return auth.error;
  try {
    const body = await readBody(request);
    await acceptAdminInvite(auth.session, body.token);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't accept the invitation. Please try again.");
  }
}