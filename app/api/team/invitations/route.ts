import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { createInvitationFor } from "@/lib/team-store";

export async function POST(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  let body: { email?: unknown; role?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const invitation = await createInvitationFor(
      auth.workspaceId,
      auth.userId,
      typeof body.email === "string" ? body.email : "",
      typeof body.role === "string" ? body.role : "",
    );
    return NextResponse.json(invitation);
  } catch (err) {
    return failure(err, "Couldn't create the invitation. Please try again.");
  }
}