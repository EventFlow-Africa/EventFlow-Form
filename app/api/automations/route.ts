import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { saveSequenceFor } from "@/lib/automations-store";
import { requireAutomations } from "@/lib/plan-guard";

/** Save one form's sequence: { formId, steps }. */
export async function PUT(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 100_000) {
    return NextResponse.json({ error: "That sequence is too large." }, { status: 413 });
  }

  let body: { formId?: unknown; steps?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    await requireAutomations(auth.workspaceId); // Influencer only
    await saveSequenceFor(auth.workspaceId, body?.formId, body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't save your sequence. Please try again.");
  }
}