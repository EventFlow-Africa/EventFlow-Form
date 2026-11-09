"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUp, Hammer, Loader2, MessageSquare, Mic, RotateCcw, Square, X } from "lucide-react";
import { TYPE_LABEL } from "@/lib/form-types";
import { blobToWav16k } from "@/lib/audio-wav";
import { notifyError, toast } from "@/lib/toast";
import { createFormFromDraft, resetBuilder } from "@/lib/workspace-client";
import { streamBuilderMessage } from "@/lib/builder-stream";
import type { BuilderConversation, BuilderMessage, FormDraft } from "@/lib/workspace-data";

const MAX = 2000;
const MAX_RECORD_SECONDS = 90;

const SUGGESTIONS = [
  { label: "Event registration", prompt: "Create a registration form for my next event." },
  { label: "Lead generation", prompt: "Create a lead capture form to collect enquiries from potential clients." },
  { label: "Applications", prompt: "Create an application form for people applying to join our programme." },
];

type VoiceState = "idle" | "recording" | "transcribing";

/** build = create or change the form; chat = talk it through, never touch the form. */
type BuilderMode = "build" | "chat";

const MODES: { id: BuilderMode; label: string; hint: string; Icon: typeof Hammer }[] = [
  { id: "build", label: "Build", hint: "Create or change your form", Icon: Hammer },
  { id: "chat", label: "Chat", hint: "Ask questions or plan, without changing your form", Icon: MessageSquare },
];

function formatTime(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/* ---------- a generated form, shown inside the chat ---------- */

function DraftCard({
  draft,
  opening,
  onOpen,
}: {
  draft: FormDraft;
  opening: boolean;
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
  // What the assistant is doing right now, and the words it has written so far.
  const [live, setLive] = useState<{ status: string; text: string; title: string; fields: { type: string; label: string }[] } | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [mode, setMode] = useState<BuilderMode>("build");

  // voice note
  const [voice, setVoice] = useState<VoiceState>("idle");
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelledRef = useRef(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const started = messages.length > 0;
  const voiceBusy = voice !== "idle";
  const canSend = input.trim().length > 0 && !busy && !voiceBusy;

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
  }, [messages, busy, started]);

  /* ----- voice note ----- */

  const releaseMic = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // If the person leaves the page mid-recording, drop it and free the microphone.
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          /* already stopped */
        }
      }
      releaseMic();
    };
  }, [releaseMic]);

  const transcribe = async (recorded: Blob) => {
    setVoice("transcribing");
    try {
      // Convert to a small 16 kHz WAV; if the browser can't, send the original recording.
      let upload: Blob = recorded;
      try {
        upload = await blobToWav16k(recorded);
      } catch {
        /* fall back to the raw recording */
      }

      const ext = upload.type.includes("wav") ? "wav" : upload.type.includes("mp4") ? "m4a" : "webm";
      const body = new FormData();
      body.append("audio", upload, `voice-note.${ext}`);

      const res = await fetch("/api/builder/transcribe", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        throw new Error(data.error || "Couldn't turn that recording into text. Please try again.");
      }

      // Put the words in the box so the person can check and edit before sending.
      setInput((prev) => `${prev.trim() ? `${prev.trimEnd()} ` : ""}${data.text}`.slice(0, MAX));
      textareaRef.current?.focus();
    } catch (err) {
      notifyError(err, "Couldn't turn that recording into text.");
    } finally {
      setVoice("idle");
    }
  };

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  };

  const cancelRecording = () => {
    cancelledRef.current = true;
    stopRecording();
  };

  const startRecording = async () => {
    if (busy || voiceBusy) return;

    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Voice notes aren't supported in this browser. You can type your request instead.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("We couldn't use your microphone. Allow microphone access in your browser, then try again.");
      return;
    }

    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    );

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      toast.error("Voice notes aren't supported in this browser. You can type your request instead.");
      return;
    }

    streamRef.current = stream;
    recorderRef.current = recorder;
    chunksRef.current = [];
    cancelledRef.current = false;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      releaseMic();
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "audio/webm" });
      chunksRef.current = [];
      if (cancelledRef.current || blob.size === 0) {
        setVoice("idle");
        return;
      }
      void transcribe(blob);
    };

    recorder.start();
    setSeconds(0);
    setVoice("recording");
    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_RECORD_SECONDS) stopRecording();
        return s + 1;
      });
    }, 1000);
  };

  /* ----- chat ----- */

  const send = async (raw: string) => {
    const message = raw.trim();
    if (!message || busy || voiceBusy) return;

    const userId = crypto.randomUUID();
    setMessages((m) => [...m, { id: userId, role: "user", text: message }]);
    setInput("");
    setBusy(true);
    setLive({ status: mode === "chat" ? "Reading your question…" : "Reading your request…", text: "", title: "", fields: [] });

    let finished = false;
    try {
      await streamBuilderMessage(
        { message, mode },
        {
          status: (status) => setLive((l) => (l ? { ...l, status } : l)),
          text: (delta) => setLive((l) => (l ? { ...l, status: "", text: l.text + delta } : l)),
          title: (title) => setLive((l) => (l ? { ...l, title } : l)),
          field: (f) => setLive((l) => (l ? { ...l, status: "", fields: [...l.fields, f] } : l)),
          done: ({ conversationId: cid, reply }) => {
            finished = true;
            setConversationId(cid);
            setMessages((m) => [...m, reply]);
            setLive(null);
            setBusy(false);
          },
        },
      );
    } catch (err) {
      if (!finished) {
        // Take the message back out of the chat and into the box, so nothing is lost and it can be sent again.
        setMessages((m) => m.filter((x) => x.id !== userId));
        setInput(message);
        notifyError(err);
      }
    } finally {
      setLive(null);
      setBusy(false);
    }
  };

  const openDraft = async (msg: BuilderMessage) => {
    if (!msg.draft) return;
    setOpeningId(msg.id);
    try {
      const { id } = await createFormFromDraft({ conversationId, draft: msg.draft });
      router.push(`/dashboard/forms/${id}`);
    } catch (err) {
      notifyError(err, "Couldn't create the form. Please try again.");
      setOpeningId(null);
    }
  };

  const startOver = async () => {
    if (busy || voiceBusy) return;
    if (!window.confirm("Start a new conversation? This one will be cleared. Forms you've already created stay as they are.")) return;
    try {
      await resetBuilder();
      setMessages([]);
      setConversationId(undefined);
      setInput("");
    } catch (err) {
      notifyError(err, "Couldn't start a new conversation.");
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
      <div
        role="radiogroup"
        aria-label="Mode"
        className="mb-3 inline-flex rounded-xl bg-[#edf1f8] p-1"
      >
        {MODES.map(({ id, label, hint, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              title={hint}
              disabled={busy || voiceBusy}
              onClick={() => setMode(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed ${
                active ? "bg-white text-[#14246b] shadow-sm" : "text-[#5b6478] hover:text-[#0b1437]"
              }`}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          );
        })}
      </div>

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
        placeholder={
          mode === "chat"
            ? "Ask a question or talk through your idea…"
            : started
              ? "Ask for changes…"
              : "Create a registration form for my next event…"
        }
        className="block w-full resize-none bg-transparent text-lg text-[#0b1437] outline-none placeholder:text-[#8a93a6]"
      />

      <div className="mt-3 flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          {/* "New conversation" lives next to the composer so it is always in reach,
              however long the thread gets. */}
          {started && voice === "idle" && (
            <button
              type="button"
              onClick={startOver}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#5b6478] transition hover:bg-[#edf1f8] hover:text-[#0b1437] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="size-4" aria-hidden /> New conversation
            </button>
          )}

          {voice === "recording" && (
            <p className="flex items-center gap-2 text-sm font-medium text-[#0b1437]" aria-live="polite">
              <span className="relative flex size-2.5" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-red-500" />
              </span>
              Recording {formatTime(seconds)}
              <span className="font-normal text-[#5b6478]">/ {formatTime(MAX_RECORD_SECONDS)}</span>
            </p>
          )}

          {voice === "transcribing" && (
            <p className="flex items-center gap-2 text-sm text-[#5b6478]" aria-live="polite">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Turning your voice note into text…
            </p>
          )}

          {voice === "idle" && (
            <p className={`text-sm text-[#5b6478] ${started ? "hidden sm:block" : ""}`}>
              Saved automatically. It will be here when you come back
              {input.length > MAX - 200 && (
                <span className="ml-2 text-amber-700">
                  {input.length}/{MAX}
                </span>
              )}
            </p>
          )}
          {started && voice === "idle" && input.length > MAX - 200 && (
            <span className="text-sm text-amber-700 sm:hidden">
              {input.length}/{MAX}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {voice === "recording" ? (
            <>
              <button
                type="button"
                onClick={cancelRecording}
                aria-label="Cancel voice note"
                className="grid size-11 place-items-center rounded-xl border border-[#e3e8f0] text-[#5b6478] transition hover:bg-[#edf1f8] hover:text-[#0b1437]"
              >
                <X className="size-5" />
              </button>
              <button
                type="button"
                onClick={stopRecording}
                aria-label="Stop recording and add to message"
                className="grid size-11 place-items-center rounded-xl bg-red-600 text-white shadow-md transition hover:bg-red-700"
              >
                <Square className="size-4 fill-current" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={startRecording}
                disabled={busy || voice === "transcribing"}
                aria-label="Record a voice note"
                title="Record a voice note"
                className="grid size-11 place-items-center rounded-xl border border-[#e3e8f0] text-[#14246b] transition hover:bg-[#edf1f8] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {voice === "transcribing" ? <Loader2 className="size-5 animate-spin" /> : <Mic className="size-5" />}
              </button>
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
            </>
          )}
        </div>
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
            Tell me what you need to collect and who you&apos;re collecting it from. Type it, or tap the microphone and
            say it. I&apos;ll help you build the form.
          </p>
        </>
      )}

      {started && (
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
                      onOpen={() => openDraft(m)}
                    />
                  )}
                </div>
              )}
            </li>
          ))}

          {busy && live && (
            <li aria-live="polite">
              <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-[#e3e8f0] bg-white px-5 py-4 shadow-sm">
                {live.text && <p className="whitespace-pre-wrap text-base leading-relaxed text-[#0b1437]">{live.text}</p>}
                {live.fields.length > 0 && (
                  <div className="mt-4 rounded-xl border border-[#e3e8f0] bg-[#f7f9fd] p-4">
                    {live.title && <p className="text-base font-semibold text-[#0b1437]">{live.title}</p>}
                    <ul className="mt-3 divide-y divide-[#e3e8f0] rounded-lg border border-[#e3e8f0] bg-white">
                      {live.fields.map((f, i) => (
                        <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                          <span className="text-[#0b1437]">{f.label}</span>
                          <span className="shrink-0 rounded-full bg-[#edf1f8] px-2.5 py-1 text-xs text-[#5b6478]">
                            {TYPE_LABEL[f.type as keyof typeof TYPE_LABEL] ?? f.type}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className={`flex items-center gap-2 text-sm text-[#5b6478] ${live.text || live.fields.length ? "mt-3" : ""}`}>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  {live.status || (mode === "chat" ? "Writing…" : live.fields.length ? "Adding more questions…" : "Putting your questions together…")}
                </p>
              </div>
            </li>
          )}

        </ol>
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