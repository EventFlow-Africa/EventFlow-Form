"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Check, Copy, Download, Loader2, RotateCcw, Sparkles, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { notifyError, toast } from "@/lib/toast";
import { fileLabel, isStoredFile, splitLinks } from "@/lib/linkify";

type Msg = { id: string; role: "user" | "assistant"; text: string };

const SUGGESTIONS = [
  "Summarize my registrations",
  "What are people answering most often?",
  "Who registered this week?",
  "Write a thank-you message for everyone who registered",
];

/** The AI's words, with links, email addresses and uploaded files made clickable. */
function Linked({ text }: { text: string }) {
  const cls = "font-medium text-[#14246b] underline underline-offset-2 break-all";
  return (
    <>
      {splitLinks(text).map((p, i) =>
        p.type === "text" ? (
          <span key={i}>{p.text}</span>
        ) : p.type === "email" ? (
          <a key={i} href={p.href} className={cls}>
            {p.text}
          </a>
        ) : (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className={cls}>
            {isStoredFile(p.href) ? `Open file (${fileLabel(p.href)})` : p.text}
          </a>
        ),
      )}
    </>
  );
}

/** Copy, download as PDF, and thumbs up / down, shown under each finished answer. */
function AnswerActions({
  formId,
  question,
  answer,
  rating,
  onRate,
}: {
  formId: string;
  question: string;
  answer: string;
  rating?: "up" | "down";
  onRate: (r: "up" | "down") => void;
}) {
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const btn =
    "grid size-8 place-items-center rounded-lg text-[#5b6478] transition hover:bg-[#e3e8f0] hover:text-[#0b1437] disabled:opacity-50";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answer);
    } catch {
      // Older browsers: copy through a hidden box.
      const box = document.createElement("textarea");
      box.value = answer;
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.select();
      document.execCommand("copy");
      box.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const exportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    // Open the tab now (browsers block pop-ups opened later), fill it when the page is ready.
    const win = window.open("", "_blank");
    try {
      const res = await fetch(`/api/forms/${formId}/insights/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, answer }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Couldn't create the PDF. Please try again.");
      }
      const html = await res.text();
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
      } else {
        const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
        window.location.assign(url);
      }
    } catch (err) {
      win?.close();
      notifyError(err, "Couldn't create the PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mt-1 flex items-center gap-0.5" role="group" aria-label="Answer actions">
      <button type="button" onClick={copy} className={btn} aria-label="Copy answer" title="Copy">
        {copied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
      </button>
      <button type="button" onClick={exportPdf} disabled={exporting} className={btn} aria-label="Download as PDF" title="Download as PDF">
        {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
      </button>
      <button type="button" onClick={() => onRate("up")} className={btn} aria-label="Good answer" aria-pressed={rating === "up"} title="Good answer">
        <ThumbsUp className={`size-4 ${rating === "up" ? "fill-[#14246b] text-[#14246b]" : ""}`} />
      </button>
      <button type="button" onClick={() => onRate("down")} className={btn} aria-label="Not helpful" aria-pressed={rating === "down"} title="Not helpful">
        <ThumbsDown className={`size-4 ${rating === "down" ? "fill-[#14246b] text-[#14246b]" : ""}`} />
      </button>
    </div>
  );
}

/** A floating "Ask AI" helper for one form's responses. It only reads, it never changes anything. */
export default function ResponsesAssistant({ formId }: { formId: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [ratings, setRatings] = useState<Record<string, "up" | "down">>({});
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const rate = async (m: Msg, question: string, rating: "up" | "down") => {
    if (ratings[m.id] === rating) return;
    setRatings((r) => ({ ...r, [m.id]: rating }));
    try {
      const res = await fetch(`/api/forms/${formId}/insights/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, question, answer: m.text }),
      });
      if (!res.ok) throw new Error();
      toast.success("Thanks for your feedback.");
    } catch {
      setRatings((r) => {
        const { [m.id]: _drop, ...rest } = r;
        return rest;
      });
      toast.error("Couldn't send your feedback. Please try again.");
    }
  };

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    const userMsg: Msg = { id: crypto.randomUUID(), role: "user", text: question };
    const history = messages.map(({ role, text }) => ({ role, text }));
    const replyId = crypto.randomUUID();
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setBusy(true);
    let started = false;
    try {
      const res = await fetch(`/api/forms/${formId}/insights`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Something went wrong. Please try again.");
      }

      // The answer arrives in pieces, and is shown as it is written.
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let final = "";
      const handle = (line: string) => {
        if (!line.trim()) return;
        let ev: { t?: string; delta?: string; answer?: string; message?: string };
        try {
          ev = JSON.parse(line);
        } catch {
          return;
        }
        if (ev.t === "text" && ev.delta) {
          const delta = ev.delta;
          if (!started) {
            started = true;
            setMessages((m) => [...m, { id: replyId, role: "assistant", text: delta }]);
          } else {
            setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, text: x.text + delta } : x)));
          }
        } else if (ev.t === "done" && ev.answer) {
          final = ev.answer;
        } else if (ev.t === "error") {
          throw new Error(ev.message || "Something went wrong. Please try again.");
        }
      };
      for (;;) {
        const { value, done } = await reader.read();
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          lines.forEach(handle);
        }
        if (done) break;
      }
      handle(buffer);
      if (!final) throw new Error("The reply was cut short. Please try again.");
      // Make sure the finished answer is exactly what is shown.
      if (started) setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, text: final } : x)));
      else setMessages((m) => [...m, { id: replyId, role: "assistant", text: final }]);
    } catch (err) {
      // Give the question back so nothing is lost.
      setMessages((m) => m.filter((x) => x.id !== userMsg.id && x.id !== replyId));
      setInput(question);
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-30 inline-flex h-14 items-center gap-2 rounded-full bg-[#14246b] px-6 text-base font-medium text-white shadow-xl transition hover:bg-[#0b1437] focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Sparkles className="size-5" aria-hidden /> Ask AI
      </button>
    );
  }

  return (
    <section
      aria-label="Ask AI about your responses"
      className="fixed bottom-4 right-4 z-40 flex h-[min(36rem,calc(100vh-2rem))] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white shadow-2xl"
    >
      <header className="flex items-center justify-between gap-2 border-b border-[#e3e8f0] px-4 py-3">
        <p className="flex items-center gap-2 text-base font-semibold text-[#0b1437]">
          <Sparkles className="size-5 text-[#2a55d4]" aria-hidden /> Ask AI
        </p>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              disabled={busy}
              aria-label="Start over"
              title="Start over"
              className="grid size-9 place-items-center rounded-lg text-[#5b6478] transition hover:bg-[#edf1f8] hover:text-[#0b1437] disabled:opacity-50"
            >
              <RotateCcw className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="grid size-9 place-items-center rounded-lg text-[#5b6478] transition hover:bg-[#edf1f8] hover:text-[#0b1437]"
          >
            <X className="size-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div>
            <p className="text-sm text-[#5b6478]">
              Ask me anything about the people who filled in this form. I read your responses and answer from them.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  className="rounded-xl border border-[#e3e8f0] bg-white px-4 py-2.5 text-left text-sm text-[#0b1437] transition hover:border-[#14246b]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) =>
          m.role === "user" ? (
            <p key={m.id} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-[#14246b] px-4 py-2.5 text-sm text-white">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className="max-w-[92%]">
              <p className="whitespace-pre-wrap rounded-2xl rounded-bl-md bg-[#f1f4fa] px-4 py-3 text-sm leading-relaxed text-[#0b1437]">
                <Linked text={m.text} />
              </p>
              {!(busy && idx === messages.length - 1) && (
                <AnswerActions
                  formId={formId}
                  question={[...messages.slice(0, idx)].reverse().find((x) => x.role === "user")?.text ?? ""}
                  answer={m.text}
                  rating={ratings[m.id]}
                  onRate={(r) => rate(m, [...messages.slice(0, idx)].reverse().find((x) => x.role === "user")?.text ?? "", r)}
                />
              )}
            </div>
          ),
        )}

        {busy && messages[messages.length - 1]?.role !== "assistant" && (
          <p className="flex items-center gap-2 text-sm text-[#5b6478]" aria-live="polite">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Reading your responses…
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
        className="border-t border-[#e3e8f0] p-3"
      >
        <div className="flex items-end gap-2">
          <label htmlFor="ask-ai-input" className="sr-only">
            Your question
          </label>
          <textarea
            id="ask-ai-input"
            ref={inputRef}
            rows={2}
            value={input}
            maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void ask(input);
              }
            }}
            placeholder="Ask about your responses…"
            className="min-h-[3rem] flex-1 resize-none rounded-xl border border-[#e3e8f0] px-3 py-2 text-sm text-[#0b1437] outline-none placeholder:text-[#8a93a6] focus:border-[#14246b]"
          />
          <button
            type="submit"
            disabled={!input.trim() || busy}
            aria-label="Send"
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#14246b] text-white transition hover:bg-[#0b1437] disabled:cursor-not-allowed disabled:bg-[#8793b0]"
          >
            <ArrowUp className="size-5" />
          </button>
        </div>
        <p className="mt-2 text-xs text-[#5b6478]">
          Your responses are sent to Google&apos;s Gemini AI to answer. It can only read them. Check important details yourself.
        </p>
      </form>
    </section>
  );
}