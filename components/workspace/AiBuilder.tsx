"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUp, RotateCcw } from "lucide-react";
import { TYPE_LABEL } from "@/lib/form-types";
import { createFormFromDraft, resetBuilder, sendBuilderMessage } from "@/lib/workspace-client";
import type { BuilderConversation, BuilderMessage, FormDraft } from "@/lib/workspace-data";

const MAX = 2000;

const SUGGESTIONS = [
  { label: "Event registration", prompt: "Create a registration form for my next event." },
  { label: "Lead generation", prompt: "Create a lead capture form to collect enquiries from potential clients." },
  { label: "Applications", prompt: "Create an application form for people applying to join our programme." },
];

/* ---------- a generated form, shown inside the chat ---------- */

function DraftCard({
  draft,
  opening,
  error,
  onOpen,
}: {
  draft: FormDraft;
  opening: boolean;
  error?: string;
  onOpen: () => void;
}) {
  return (
    <div className="mt-4 rounded-xl border border-[#e3e8f0] bg-[#f7f9fd] p-5">
      <p className="text-base font-semibold text-[#0b1437]">{draft.title}</p>
      {draft.description && <p className="mt-1 text-sm text-[#5b6478]">{draft.description}</p>}

      <ul className="mt-4 divide-y divide-[#e3e8f0] rounded-lg border border-[#e3e8f0] bg-white">
        {draft.fields.map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className={f.type === "heading" ? "font-semibold text-[#0b1437]" : "text-[#0b1437]"}>
              {f.label}
              {f.required && <span className="ml-0.5 text-red-500">*</span>}
            </span>
            <span className="shrink-0 rounded-full bg-[#edf1f8] px-2.5 py-1 text-xs text-[#5b6478]">
              {TYPE_LABEL[f.type]}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onOpen}
          disabled={opening}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#14246b] px-4 text-sm font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          {opening ? "Creating…" : "Open in editor"} <ArrowRight className="size-4" aria-hidden />
        </button>
        <span className="text-sm text-[#5b6478]">Ask for changes below to refine it first.</span>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- main ---------- */

export default function AiBuilder({
  firstName,
  initial,
}: {
  firstName: string;
  initial: BuilderConversation;
}) {
  const router = useRouter();
  const [conversationId, setConversationId] = useState(initial.conversationId);
  const [messages, setMessages] = useState<BuilderMessage[]>(initial.messages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retryText, setRetryText] = useState("");
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<{ id: string; text: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const started = messages.length > 0;
  const canSend = input.trim().length > 0 && !busy;

  // Grow the box as the person types.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [input, started]);

  // Keep the newest message in view.
  useEffect(() => {
    if (started) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy, error, started]);

  const send = async (raw: string, alreadyShown = false) => {
    const message = raw.trim();
    if (!message || busy) return;

    if (!alreadyShown) {
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: "user", text: message }]);
    }
    setInput("");
    setError("");
    setRetryText("");
    setBusy(true);

    try {
      const { conversationId: cid, reply } = await sendBuilderMessage({ conversationId, message });
      setConversationId(cid);
      setMessages((m) => [...m, reply]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setRetryText(message);
    } finally {
      setBusy(false);
    }
  };

  const openDraft = async (msg: BuilderMessage) => {
    if (!msg.draft) return;
    setOpenError(null);
    setOpeningId(msg.id);
    try {
      const { id } = await createFormFromDraft({ conversationId, draft: msg.draft });
      router.push(`/dashboard/forms/${id}`);
    } catch (err) {
      setOpenError({ id: msg.id, text: err instanceof Error ? err.message : "Couldn't create the form. Please try again." });
      setOpeningId(null);
    }
  };

  const startOver = async () => {
    if (!window.confirm("Start a new conversation? This one will be cleared. Forms you've already created stay as they are.")) return;
    setError("");
    try {
      await resetBuilder();
      setMessages([]);
      setConversationId(undefined);
      setRetryText("");
      setOpenError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start a new conversation.");
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  };

  const composer = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send(input);
      }}
      className="rounded-2xl border border-[#e3e8f0] bg-white p-4 shadow-sm focus-within:border-[#14246b] focus-within:ring-2 focus-within:ring-[#14246b]/10 sm:p-5"
    >
      <label htmlFor="builder-input" className="sr-only">
        Describe the form you need
      </label>
      <textarea
        id="builder-input"
        ref={textareaRef}
        value={input}
        onChange={(e) => setInput(e.target.value.slice(0, MAX))}
        onKeyDown={onKeyDown}
        rows={started ? 2 : 4}
        placeholder={started ? "Ask for changes…" : "Create a registration form for my next event…"}
        className="block w-full resize-none bg-transparent text-lg text-[#0b1437] outline-none placeholder:text-[#8a93a6]"
      />
      <div className="mt-3 flex items-center justify-between gap-4">
        <p className="text-sm text-[#5b6478]">
          Your conversation is saved in your account
          {input.length > MAX - 200 && (
            <span className="ml-2 text-amber-700">
              {input.length}/{MAX}
            </span>
          )}
        </p>
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className={`grid size-11 shrink-0 place-items-center rounded-xl text-white transition ${
            canSend ? "bg-[#14246b] shadow-md hover:bg-[#0b1437]" : "cursor-not-allowed bg-[#8793b0]"
          }`}
        >
          <ArrowUp className="size-5" />
        </button>
      </div>
    </form>
  );

  return (
    <div className="mx-auto mt-14 max-w-4xl sm:mt-20">
      {!started && (
        <>
          <h2 className="font-dela max-w-3xl text-3xl font-normal leading-[1.15] text-[#0b1437] sm:text-5xl">
            Hi {firstName}. What are we collecting today?
          </h2>
          <p className="mt-6 text-lg text-[#5b6478]">
            Tell me what you need to collect and who you&apos;re collecting it from. I&apos;ll help you build the form.
          </p>
        </>
      )}

      {started && (
        <>
          <div className="mb-6 flex justify-end">
            <button
              type="button"
              onClick={startOver}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#5b6478] transition hover:bg-white hover:text-[#0b1437]"
            >
              <RotateCcw className="size-4" aria-hidden /> New conversation
            </button>
          </div>

          <ol className="space-y-6" aria-label="Conversation">
            {messages.map((m) => (
              <li key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
                {m.role === "user" ? (
                  <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-[#14246b] px-5 py-3.5 text-base text-white">
                    {m.text}
                  </p>
                ) : (
                  <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-[#e3e8f0] bg-white px-5 py-4 shadow-sm">
                    <p className="whitespace-pre-wrap text-base leading-relaxed text-[#0b1437]">{m.text}</p>
                    {m.draft && (
                      <DraftCard
                        draft={m.draft}
                        opening={openingId === m.id}
                        error={openError?.id === m.id ? openError.text : undefined}
                        onOpen={() => openDraft(m)}
                      />
                    )}
                  </div>
                )}
              </li>
            ))}

            {busy && (
              <li aria-live="polite">
                <p className="inline-block rounded-2xl rounded-bl-md border border-[#e3e8f0] bg-white px-5 py-3.5 text-base text-[#5b6478] shadow-sm">
                  Working on your form…
                </p>
              </li>
            )}

            {error && (
              <li>
                <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                  {retryText && (
                    <button type="button" onClick={() => send(retryText, true)} className="ml-3 font-semibold underline">
                      Try again
                    </button>
                  )}
                </div>
              </li>
            )}
          </ol>
        </>
      )}

      {!started && error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          {retryText && (
            <button type="button" onClick={() => send(retryText, true)} className="ml-3 font-semibold underline">
              Try again
            </button>
          )}
        </p>
      )}

      <div className={started ? "sticky bottom-4 mt-8" : "mt-12"}>{composer}</div>

      {!started && (
        <div className="mt-6 flex flex-wrap gap-3">
          {SUGGESTIONS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setInput(s.prompt);
                textareaRef.current?.focus();
              }}
              className="rounded-xl border border-[#e3e8f0] bg-white px-4 py-2.5 text-base text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}