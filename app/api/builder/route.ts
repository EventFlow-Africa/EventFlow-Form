import { NextResponse } from "next/server";
import { askBuilderStream } from "@/lib/ai-builder";
import { authorize, failure } from "@/lib/api-auth";
import { assertQuota, clearConversation, loadState, saveTurnFast } from "@/lib/builder-store";
import { HttpError } from "@/lib/forms-store";
import type { BuilderMessage } from "@/lib/workspace-data";

// No `export const runtime / dynamic / maxDuration` here: cacheComponents is enabled.

/**
 * The reply is sent as it is written: one JSON object per line.
 *   {"t":"status","text":"..."}   what is happening now
 *   {"t":"text","delta":"..."}    more of the reply
 *   {"t":"done","conversationId":"...","reply":{...}}
 *   {"t":"error","message":"..."}
 * The person sees the first words within a second, instead of waiting for the whole answer.
 */
export async function POST(request: Request) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 20_000) {
    return NextResponse.json({ error: "That message is too long." }, { status: 413 });
  }

  let body: { message?: unknown; mode?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 2000) {
    return NextResponse.json({ error: "Write a message between 1 and 2,000 characters." }, { status: 400 });
  }
  const mode = body.mode === "chat" ? "chat" : "build";
  const uid = auth.userId;
  const t0 = Date.now();

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
        } catch {
          /* the person closed the page */
        }
      };

      try {
        // The first line goes out straight away, so the screen reacts at once.
        send({ t: "status", text: mode === "chat" ? "Reading your question…" : "Reading your request…" });

        // Checking the daily limit and loading the saved chat happen at the same time.
        const [, state] = await Promise.all([assertQuota(uid), loadState(uid)]);
        console.log(`[builder] limit check and chat loaded in ${Date.now() - t0} ms`);

        const { text, draft } = await askBuilderStream(
          { history: state.messages, draft: state.draft, message, mode },
          (e) => send(e),
        );

        const userMessage: BuilderMessage = { id: crypto.randomUUID(), role: "user", text: message };
        const reply: BuilderMessage = { id: crypto.randomUUID(), role: "assistant", text, ...(draft ? { draft } : {}) };

        // Show the finished form first; saving happens after, so it never makes the person wait.
        console.log(`[builder] reply ready after ${Date.now() - t0} ms`);
        send({ t: "done", conversationId: uid, reply });
        await saveTurnFast(uid, state, userMessage, reply).catch((err) => console.error("[builder] couldn't save the chat:", err));
      } catch (err) {
        const message = err instanceof HttpError ? err.message : "Something went wrong. Please try again.";
        if (!(err instanceof HttpError)) console.error("[builder] failed:", err);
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
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

/** Start a new conversation. */
export async function DELETE(request: Request) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;
  try {
    await clearConversation(auth.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't start a new conversation. Please try again.");
  }
}