import { NextResponse } from "next/server";
import { failure } from "@/lib/api-auth";
import { getSession } from "@/lib/session";
import { isEmailVerified } from "@/lib/verification";

/** { verified: true } once the signed-in person's email is confirmed (or they're exempt). */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  try {
    return NextResponse.json({ verified: await isEmailVerified(session.uid) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return failure(err, "Couldn't check right now.");
  }
}