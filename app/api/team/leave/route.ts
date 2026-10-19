import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { leaveWorkspaceFor } from "@/lib/team-store";

export async function POST(request: Request) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;
  try {
    await leaveWorkspaceFor(auth.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't leave the workspace. Please try again.");
  }
}