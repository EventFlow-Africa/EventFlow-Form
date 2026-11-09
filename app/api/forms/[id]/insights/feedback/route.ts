import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authorize, failure } from "@/lib/api-auth";
import { adminDb } from "@/lib/firebase-admin";
import { HttpError, getOwnedForm } from "@/lib/forms-store";

// No `export const runtime / dynamic` here: cacheComponents is enabled.

/** Thumbs up / down on an AI answer. Saved in "ai_feedback" so you can see what people think. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "viewer");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 40_000) {
    return NextResponse.json({ error: "That message is too long." }, { status: 413 });
  }
  let body: { rating?: unknown; question?: unknown; answer?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const rating = body.rating === "up" || body.rating === "down" ? body.rating : null;
  if (!rating) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const question = typeof body.question === "string" ? body.question.slice(0, 1000) : "";
  const answer = typeof body.answer === "string" ? body.answer.slice(0, 4000) : "";

  try {
    const { id } = await params;
    if (!(await getOwnedForm(auth.workspaceId, id))) throw new HttpError(404, "That form wasn't found.");
    await adminDb.collection("ai_feedback").add({
      source: "responses-assistant",
      rating,
      userId: auth.userId,
      workspaceId: auth.workspaceId,
      formId: id,
      question,
      answer,
      createdAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't save your feedback. Please try again.");
  }
}