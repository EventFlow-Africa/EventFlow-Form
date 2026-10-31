import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { setSequenceActiveFor } from "@/lib/automations-store";
import { requireAutomations } from "@/lib/plan-guard";

/** Turn one form's sequence on or off: { formId, active }. */
export async function PUT(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  let body: { formId?: unknown; active?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (typeof body.active !== "boolean") return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    // Turning a sequence ON needs the Influencer plan.
    // Turning it OFF is always allowed, so someone who downgraded can still stop it.
    if (body.active) await requireAutomations(auth.workspaceId);
    await setSequenceActiveFor(auth.workspaceId, body.formId, body.active);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't change that. Please try again.");
  }
}