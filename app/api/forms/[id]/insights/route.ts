import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { assertQuota, recordUse } from "@/lib/builder-store";
import { HttpError, getOwnedForm, toFormDoc } from "@/lib/forms-store";
import { MAX_RESPONSES_READ, askAboutResponses, type InsightMessage } from "@/lib/response-insights";
import type { Answers, FormResponse } from "@/lib/form-types";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

/**
 * Ask the AI a question about one form's responses. Read-only.
 * The answer is sent as it is written, one JSON object per line:
 *   {"t":"text","delta":"..."}   {"t":"done","answer":"..."}   {"t":"error","message":"..."}
 */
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
        .slice(-6)
    : [];

  const { id } = await params;
  const encoder = new TextEncoder();
  const t0 = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
        } catch {
          /* the person closed the panel */
        }
      };
      try {
        // The daily limit and the form are checked at the same time. Only the newest responses are read.
        const [, snap] = await Promise.all([assertQuota(auth.userId), getOwnedForm(auth.workspaceId, id)]);
        if (!snap) throw new HttpError(404, "That form wasn't found.");
        const rs = await snap.ref.collection("responses").orderBy("submittedAt", "desc").limit(MAX_RESPONSES_READ).get();
        if (rs.empty) {
          const answer = "There are no responses yet, so there's nothing to look at. Share your form to start collecting them.";
          send({ t: "done", answer });
          return;
        }
        const responses: FormResponse[] = rs.docs.map((r) => ({
          id: r.id,
          submittedAt: (r.get("submittedAt")?.toDate?.() ?? new Date()).toISOString(),
          answers: (r.get("answers") ?? {}) as Answers,
        }));
        console.log(`[insights] form and ${responses.length} responses loaded in ${Date.now() - t0} ms`);

        const form = toFormDoc(snap.id, snap.data() ?? {});
        const answer = await askAboutResponses(
          { form, responses, history, question },
          (delta) => send({ t: "text", delta }),
        );
        console.log(`[insights] answer ready after ${Date.now() - t0} ms`);
        send({ t: "done", answer });
        await recordUse(auth.userId).catch(() => {});
      } catch (err) {
        const message = err instanceof HttpError ? err.message : "Something went wrong. Please try again.";
        if (!(err instanceof HttpError)) console.error("[insights] failed:", err);
        send({ t: "error", message });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}