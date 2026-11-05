import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { cancelScheduledChange, scheduleDowngrade } from "@/lib/billing-store";

export async function POST(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;
  let body: { plan?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    return NextResponse.json(await scheduleDowngrade(auth.workspaceId, typeof body.plan === "string" ? body.plan : ""));
  } catch (err) {
    return failure(err, "Couldn't schedule the change. Please try again.");
  }
}

export async function DELETE(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    await cancelScheduledChange(auth.workspaceId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't cancel the change. Please try again.");
  }
}