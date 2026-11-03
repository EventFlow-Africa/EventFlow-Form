import { NextResponse } from "next/server";
import { askBuilder } from "@/lib/ai-builder";
import { authorize, failure } from "@/lib/api-auth";
import { assertQuota, clearConversation, loadConversation, loadLatestDraft, recordUse, saveTurn } from "@/lib/builder-store";
import type { BuilderMessage } from "@/lib/workspace-data";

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
  // Anything other than "chat" is treated as "build" (the default).
  const mode = body.mode === "chat" ? "chat" : "build";

  try {
    await assertQuota(auth.userId);

    const conversation = await loadConversation(auth.userId);
    // The saved form, so "change the title" still works after closing the tab and coming back.
    const lastDraft = await loadLatestDraft(auth.userId);
    const { text, draft } = await askBuilder({ history: conversation.messages, draft: lastDraft, message, mode });

    const userMessage: BuilderMessage = { id: crypto.randomUUID(), role: "user", text: message };
    const reply: BuilderMessage = { id: crypto.randomUUID(), role: "assistant", text, ...(draft ? { draft } : {}) };

    await saveTurn(auth.userId, userMessage, reply);
    await recordUse(auth.userId);
    return NextResponse.json({ conversationId: auth.userId, reply });
  } catch (err) {
    return failure(err, "Something went wrong. Please try again.");
  }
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