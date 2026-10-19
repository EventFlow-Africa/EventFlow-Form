import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { getSession } from "@/lib/session";
import { acceptInvitationFor } from "@/lib/team-store";

export async function POST(request: Request) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;

  let body: { token?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const session = await getSession();
    const result = await acceptInvitationFor(auth.userId, session?.email ?? "", typeof body.token === "string" ? body.token : "");
    return NextResponse.json(result);
  } catch (err) {
    return failure(err, "Couldn't accept the invitation. Please try again.");
  }
}