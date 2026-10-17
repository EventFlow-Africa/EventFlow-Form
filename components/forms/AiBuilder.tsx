"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronDown, Loader2, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import {
  CATEGORIES,
  EXAMPLE_PROMPT,
  FIELD_TYPE_LABELS,
  SUGGESTIONS,
  type GeneratedForm,
} from "@/lib/ai-form";
import { createFormFromGenerated } from "@/lib/form-store";

const MAX = 2000;
const inputClass =
  "w-full rounded-xl border border-black/[0.12] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/40 focus:border-indigo focus:ring-4 focus:ring-indigo/10";

export function AiBuilder() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [prompt, setPrompt] = useState("");
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("auto");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<GeneratedForm | null>(null);

  const canGenerate = prompt.trim().length >= 10 && !loading;

  async function generate() {
    if (!canGenerate) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/forms/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          name: name.trim() || undefined,
          purpose: purpose === "auto" ? undefined : purpose,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.form) throw new Error(data?.error ?? "Something went wrong.");
      setForm(data.form as GeneratedForm);
    } catch (e) {
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function openInEditor() {
    if (!form || saving) return;
    setSaving(true);
    setError("");
    try {
      const { id } = await createFormFromGenerated(form);
      router.push(`/forms/${id}`);
    } catch {
      setError("We couldn't save the form. Please try again.");
      setSaving(false);
    }
  }

  /* ---------- Review step ---------- */
  if (form) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-indigo-soft px-3 py-1.5 text-xs font-semibold text-indigo">
          <Sparkles className="size-3.5" /> Your form is ready
        </p>
        <h1 className="font-dela mt-4 text-3xl">{form.name}</h1>
        {form.description && <p className="mt-2 text-ink/70">{form.description}</p>}

        <ul className="mt-8 space-y-2">
          {form.fields.map((f, i) => (
            <motion.li
              key={`${f.label}-${i}`}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : i * 0.05 }}
              className="rounded-xl border border-black/[0.08] bg-white px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">
                  {f.label}
                  {f.required && <span className="ml-1 text-red-600" aria-label="required">*</span>}
                </p>
                <span className="shrink-0 rounded-full bg-mist px-2.5 py-1 text-xs text-ink/60">
                  {FIELD_TYPE_LABELS[f.type]}
                </span>
              </div>
              {f.options.length > 0 && <p className="mt-1.5 text-xs text-ink/60">{f.options.join(" · ")}</p>}
            </motion.li>
          ))}
        </ul>

        <div className="mt-4 rounded-xl bg-indigo-soft px-4 py-3 text-sm">
          <p className="font-semibold">After someone submits</p>
          <p className="mt-1 text-ink/70">
            {f_after(form)}
          </p>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={openInEditor}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo disabled:opacity-60"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {saving ? "Saving" : "Open in editor"}
            {!saving && <ArrowRight className="size-4" />}
          </button>
          <button
            type="button"
            onClick={() => { setForm(null); setError(""); }}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-6 py-3.5 text-sm font-semibold transition hover:border-ink"
          >
            <RotateCcw className="size-4" /> Change my description
          </button>
        </div>
      </div>
    );
  }

  /* ---------- Prompt step ---------- */
  return (
    <div className="mx-auto max-w-2xl">
      <p className="inline-flex items-center gap-2 rounded-full bg-indigo-soft px-3 py-1.5 text-xs font-semibold text-indigo">
        <Sparkles className="size-3.5" /> AI form builder
      </p>
      <h1 className="font-dela mt-4 text-3xl sm:text-4xl">What kind of form do you want to create?</h1>
      <p className="mt-3 leading-relaxed text-ink/70">
        Tell us what you&apos;re collecting, who the form is for, and what you need to know. We&apos;ll handle the structure.
      </p>

      <div className="mt-8 rounded-2xl border border-black/[0.08] bg-white p-3 shadow-sm focus-within:border-indigo focus-within:ring-4 focus-within:ring-indigo/10">
        <label htmlFor="prompt" className="sr-only">Describe your form</label>
        <textarea
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value.slice(0, MAX))}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") generate(); }}
          rows={5}
          placeholder="e.g. A registration form for my leadership conference. Collect name, email, phone and company, and ask about dietary needs."
          className="w-full resize-none bg-transparent p-2 text-[15px] leading-relaxed outline-none placeholder:text-ink/40"
        />
        <div className="flex items-center justify-between gap-3 border-t border-black/[0.08] pt-3">
          <button
            type="button"
            onClick={() => setPrompt(EXAMPLE_PROMPT)}
            className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-ink/70 hover:bg-black/5 hover:text-ink"
          >
            <Wand2 className="size-4" /> Use example
          </button>
          <button
            type="button"
            onClick={generate}
            disabled={!canGenerate}
            aria-busy={loading}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo disabled:opacity-50"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {loading ? "Building your form" : "Generate my form"}
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setPrompt(s)}
            className="rounded-full border border-black/[0.08] bg-white px-4 py-2 text-sm text-ink/70 transition hover:border-ink hover:text-ink"
          >
            {s}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium">
            Form name <span className="font-normal text-ink/60">(optional)</span>
          </label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Future Leaders Summit" className={inputClass} />
        </div>
        <div>
          <label htmlFor="purpose" className="mb-1.5 block text-sm font-medium">
            Form purpose <span className="font-normal text-ink/60">(optional)</span>
          </label>
          <div className="relative">
            <select id="purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className={`${inputClass} appearance-none pr-10`}>
              <option value="auto">Let AI decide</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-ink/50" />
          </div>
        </div>
      </div>
    </div>
  );
}

function f_after(form: GeneratedForm) {
  const a = form.afterSubmit;
  return a.mode === "redirect"
    ? `Shows "${a.heading}" then sends people to ${a.redirectUrl}`
    : `Shows "${a.heading}": ${a.message}`;
}