import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { assertQuota, recordUse } from "@/lib/builder-store";
import { getFormForEditor } from "@/lib/forms-store";
import { askAboutResponses, type InsightMessage } from "@/lib/response-insights";

/** Ask the AI a question about one form's responses. Read-only. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "viewer");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 30_000) {
    return NextResponse.json({ error: "That message is too long." }, { status: 413 });
  }

  let body: { question?: unknown; history?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 1000) {
    return NextResponse.json({ error: "Write a question between 1 and 1,000 characters." }, { status: 400 });
  }
  const history: InsightMessage[] = Array.isArray(body.history)
    ? body.history
        .filter((m): m is InsightMessage => !!m && typeof m === "object" && (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
        .slice(-8)
    : [];

  try {
    const { id } = await params;
    const found = await getFormForEditor(auth.workspaceId, id);
    if (!found) return NextResponse.json({ error: "That form wasn't found." }, { status: 404 });
    if (found.responses.length === 0) {
      return NextResponse.json({ answer: "There are no responses yet, so there's nothing to look at. Share your form to start collecting them." });
    }

    await assertQuota(auth.userId); // same daily AI allowance as the form builder
    const answer = await askAboutResponses({ form: found.form, responses: found.responses, history, question });
    await recordUse(auth.userId);
    return NextResponse.json({ answer });
  } catch (err) {
    return failure(err, "Something went wrong. Please try again.");
  }
}