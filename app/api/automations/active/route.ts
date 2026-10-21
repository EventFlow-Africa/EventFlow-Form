import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { setSequenceActiveFor } from "@/lib/automations-store";

export async function PUT(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  let body: { active?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (typeof body.active !== "boolean") return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    await setSequenceActiveFor(auth.workspaceId, body.active);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't change that. Please try again.");
  }
}