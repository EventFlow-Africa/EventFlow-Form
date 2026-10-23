"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, Link2, Upload, X } from "lucide-react";
import { TYPE_LABEL } from "@/lib/form-types";
import { createFormFromDraft, importFormFromSource } from "@/lib/workspace-client";
import type { FormDraft } from "@/lib/workspace-data";
import GoogleFormsImport from "./GoogleFormsImport";

const ACCEPT = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_TEXT = 20_000;

const fieldCls =
  "w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#8a93a6] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

const STEPS = ["Add your form", "Check what we found", "Edit and publish"];

export default function ImportForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [result, setResult] = useState<{ draft: FormDraft; notes: string[] } | null>(null);
  const [title, setTitle] = useState("");
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState("");

  const choose = (f: File | null | undefined) => {
    if (!f) return;
    if (!ACCEPT.includes(f.type)) {
      setError("Choose a PNG, JPG, WebP or PDF file.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("That file is over 4 MB. Try a smaller screenshot or fewer pages.");
      return;
    }
    setError("");
    setFile(f);
  };

  const run = async () => {
    setError("");
    const url = link.trim();
    if (!url && !file && !text.trim()) {
      setError("Paste a link, upload a file or paste the questions first.");
      return;
    }
    if (url && !/^https:\/\//i.test(url)) {
      setError("Paste the full link to your form, starting with https://");
      return;
    }
    setBusy(true);
    try {
      // A link is used on its own. Otherwise the file and/or pasted text.
      const r = await importFormFromSource(url ? { url } : { file: file ?? undefined, text: text.trim() || undefined });
      setResult(r);
      setTitle(r.draft.title);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't import that form. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const open = async () => {
    if (!result) return;
    setOpenError("");
    setOpening(true);
    try {
      const { id } = await createFormFromDraft({ draft: { ...result.draft, title: title.trim() || "Untitled form" } });
      router.push(`/dashboard/forms/${id}`);
    } catch (err) {
      setOpenError(err instanceof Error ? err.message : "Couldn't create the form. Please try again.");
      setOpening(false);
    }
  };

  const startOver = () => {
    setResult(null);
    setOpenError("");
    setError("");
  };

  const step = result ? 1 : 0;

  return (
    <div>
      <ol className="mt-8 flex flex-wrap gap-x-8 gap-y-3" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className="flex items-center gap-3 text-sm">
            <span
              className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${
                i <= step ? "bg-[#14246b] text-white" : "bg-[#edf1f8] text-[#5b6478]"
              }`}
            >
              {i + 1}
            </span>
            <span className={i === step ? "font-medium text-[#0b1437]" : "text-[#5b6478]"}>{s}</span>
          </li>
        ))}
      </ol>

      {!result ? (
        <div className="mt-10">
          {/* Google Forms: sign in and pick a form */}
          <GoogleFormsImport
            disabled={busy}
            onImported={(r) => {
              setError("");
              setResult(r);
              setTitle(r.draft.title);
            }}
            onError={setError}
          />

          {/* Link */}
          <div>
            <label htmlFor="import-link" className="mb-2 block text-base font-medium text-[#0b1437]">
              Paste a link to your form
            </label>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[#8a93a6]"
                aria-hidden
              />
              <input
                id="import-link"
                type="url"
                inputMode="url"
                value={link}
                onChange={(e) => {
                  setLink(e.target.value.slice(0, 2000));
                  setError("");
                }}
                placeholder="https://forms.gle/…"
                className={`${fieldCls} h-12 pl-12`}
              />
            </div>
            <p className="mt-2 text-sm text-[#5b6478]">
              Works with public forms from Google Forms, Zoho Forms and Jotform, and some others. Anyone with the link must be
              able to open the form. For other platforms, such as Cognito Forms, upload a screenshot or PDF below.
            </p>
          </div>
          <p className="my-8 text-center text-sm text-[#5b6478]">or</p>

          {/* Upload */}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a screenshot or PDF"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {file ? (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#e3e8f0] bg-white px-5 py-4 shadow-sm">
              <span className="flex min-w-0 items-center gap-3">
                <FileText className="size-5 shrink-0 text-[#14246b]" aria-hidden />
                <span className="truncate text-base text-[#0b1437]">{file.name}</span>
                <span className="shrink-0 text-sm text-[#5b6478]">{(file.size / 1024).toFixed(0)} KB</span>
              </span>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label="Remove file"
                className="grid size-9 shrink-0 place-items-center rounded-lg text-[#5b6478] transition hover:bg-[#f6f8fc] hover:text-red-600"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                choose(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
                dragging ? "border-[#2a55d4] bg-[#eaf0fd]" : "border-[#d9dfeb] bg-white"
              }`}
            >
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#e3ebfb] text-[#14246b]">
                <Upload className="size-5" aria-hidden />
              </span>
              <p className="mt-4 text-base font-semibold text-[#0b1437]">Drop a screenshot or PDF of your form here</p>
              <p className="mt-1 text-sm text-[#5b6478]">PNG, JPG, WebP or PDF, up to 4 MB</p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-5 inline-flex h-11 items-center rounded-xl border border-[#e3e8f0] bg-white px-5 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
              >
                Choose a file
              </button>
            </div>
          )}

          {/* Paste */}
          <div className="mt-8">
            <label htmlFor="import-text" className="mb-2 block text-base font-medium text-[#0b1437]">
              Or paste the questions
            </label>
            <textarea
              id="import-text"
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
              placeholder={"1. Full name (required)\n2. Email address (required)\n3. Which session will you attend? Morning / Afternoon"}
              className={`${fieldCls} resize-y py-3`}
            />
          </div>

          {error && (
            <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={run}
            disabled={busy}
            className="mt-6 inline-flex h-[52px] items-center gap-2.5 rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
          >
            {busy ? "Reading your form…" : "Import with AI"} {!busy && <ArrowRight className="size-5" aria-hidden />}
          </button>
          <p aria-live="polite" className="mt-3 min-h-5 text-sm text-[#5b6478]">
            {busy && "This usually takes a few seconds. Please keep this page open."}
          </p>

          {/* What to expect */}
          <div className="mt-10 grid gap-6 rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-sm sm:grid-cols-2">
            <div>
              <h2 className="text-base font-semibold text-[#0b1437]">What comes across</h2>
              <ul className="mt-3 space-y-1.5 text-sm text-[#5b6478]">
                <li>Questions, in the same order</li>
                <li>Answer choices</li>
                <li>Which questions are required</li>
                <li>Section headings</li>
              </ul>
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0b1437]">What doesn&apos;t</h2>
              <ul className="mt-3 space-y-1.5 text-sm text-[#5b6478]">
                <li>Past responses</li>
                <li>Skip rules and scoring</li>
                <li>Payments and file-upload questions</li>
              </ul>
            </div>
          </div>
          <p className="mt-4 text-sm text-[#5b6478]">
            Your file, your text, or the public page at your link is sent to Google&apos;s Gemini AI to read the questions. EventFlow doesn&apos;t keep it. Forms imported by signing in to Google are read directly and don&apos;t use AI.
          </p>
        </div>
      ) : (
        <div className="mt-10">
          <h2 className="text-xl font-semibold tracking-tight text-[#0b1437]">Here&apos;s what we found</h2>
          <p className="mt-2 text-base text-[#5b6478]">Check it over. You can change anything in the editor.</p>

          <div className="mt-6 rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-sm">
            <label htmlFor="import-title" className="mb-2 block text-sm font-medium text-[#0b1437]">
              Form name
            </label>
            <input
              id="import-title"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              className={`${fieldCls} h-12`}
            />

            <ul className="mt-6 divide-y divide-[#e3e8f0] rounded-xl border border-[#e3e8f0]">
              {result.draft.fields.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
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
          </div>

          {result.notes.length > 0 && (
            <div className="mt-5 rounded-2xl border border-[#f0d9a0] bg-[#fff1cf] px-6 py-5">
              <p className="text-base font-semibold text-[#0b1437]">Check these before you publish</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#0b1437]">
                {result.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          {openError && (
            <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {openError}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={open}
              disabled={opening}
              className="inline-flex h-[52px] items-center gap-2.5 rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
            >
              {opening ? "Creating…" : "Open in editor"} {!opening && <ArrowRight className="size-5" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={startOver}
              disabled={opening}
              className="inline-flex h-[52px] items-center rounded-xl border border-[#e3e8f0] bg-white px-5 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
            >
              Start over
            </button>
          </div>
        </div>
      )}
    </div>
  );
}