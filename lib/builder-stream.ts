/*
  Talks to /api/builder and passes the reply on as it is written.
  Place at: lib/builder-stream.ts
*/

import type { BuilderMessage } from "./workspace-data";

export async function streamBuilderMessage(
  input: { message: string; mode: "build" | "chat" },
  on: {
    status?: (text: string) => void;
    text?: (delta: string) => void;
    /** The form's title, then each question, as they are written. */
    title?: (title: string) => void;
    field?: (f: { type: string; label: string }) => void;
    /** The finished reply. Called the moment it arrives, before saving has finished. */
    done?: (result: { conversationId: string; reply: BuilderMessage }) => void;
  },
): Promise<{ conversationId: string; reply: BuilderMessage }> {
  const res = await fetch("/api/builder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  // Problems found before the reply starts (signed out, too long ...) come back as plain JSON.
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string })?.error || "Something went wrong. Please try again.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const result: { value: { conversationId: string; reply: BuilderMessage } | null } = { value: null };

  const handle = (line: string) => {
    if (!line.trim()) return;
    let ev: { t?: string; text?: string; delta?: string; title?: string; type?: string; label?: string; message?: string; conversationId?: string; reply?: BuilderMessage };
    try {
      ev = JSON.parse(line);
    } catch {
      return;
    }
    if (ev.t === "status" && ev.text) on.status?.(ev.text);
    else if (ev.t === "text" && ev.delta) on.text?.(ev.delta);
    else if (ev.t === "title" && ev.title) on.title?.(ev.title);
    else if (ev.t === "field" && ev.label) on.field?.({ type: ev.type ?? "text", label: ev.label });
    else if (ev.t === "error") throw new Error(ev.message || "Something went wrong. Please try again.");
    else if (ev.t === "done" && ev.reply && ev.conversationId) {
      result.value = { conversationId: ev.conversationId, reply: ev.reply };
      on.done?.(result.value);
    }
  };

  for (;;) {
    const { value, done: finished } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const l of lines) handle(l);
    }
    if (finished) break;
  }
  handle(buffer);
  if (!result.value) throw new Error("The reply was cut short. Please try again.");
  return result.value;
}