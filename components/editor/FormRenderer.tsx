"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { CHOICE_TYPES } from "@/lib/ai-form";
import { DEFAULT_BRAND_COLOR, isHexColor, readableOn, safeLogoUrl } from "@/lib/brand";
import { visibleFields } from "@/lib/conditions";
import type { EditorField, FormDraft } from "@/lib/form-store";
import type { Answer } from "@/lib/response-store";

export type Answers = Record<string, Answer>;

/** Throw this from onSubmit to show a specific message instead of the generic one. */
export class ClosedError extends Error {}

const fieldClass =
  "w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-ink/40 focus:border-[var(--accent)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--accent)_15%,transparent)]";

function validate(fields: EditorField[], values: Answers) {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = values[f.id];
    const empty = Array.isArray(v) ? v.length === 0 : !(v ?? "").trim();
    if (empty) {
      if (f.required) errors[f.id] = "This field is required.";
      continue;
    }
    const s = String(v);
    if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(s)) errors[f.id] = "Enter a valid email address.";
    else if (f.type === "phone" && s.replace(/\D/g, "").length < 7) errors[f.id] = "Enter a valid phone number.";
    else if (f.type === "url") {
      try { new URL(s); } catch { errors[f.id] = "Enter a full web address, like https://example.com."; }
    } else if (f.type === "number") {
      const n = Number(s);
      if (Number.isNaN(n)) errors[f.id] = "Enter a number.";
      else if (f.min != null && n < f.min) errors[f.id] = `Enter ${f.min} or more.`;
      else if (f.max != null && n > f.max) errors[f.id] = `Enter ${f.max} or less.`;
    } else if (f.type === "short_text" || f.type === "long_text") {
      if (f.min != null && s.trim().length < f.min) errors[f.id] = `Enter at least ${f.min} characters.`;
      else if (f.max != null && s.length > f.max) errors[f.id] = `Use ${f.max} characters or fewer.`;
    }
  }
  return errors;
}

const INPUT_TYPE: Partial<Record<EditorField["type"], string>> = {
  email: "email", phone: "tel", number: "number", url: "url", date: "date",
};

function Control({ f, value, onChange, invalid }: { f: EditorField; value: Answer; onChange: (v: Answer) => void; invalid: boolean }) {
  const text = typeof value === "string" ? value : "";
  const list = Array.isArray(value) ? value : [];

  if (f.type === "long_text") {
    return <textarea aria-invalid={invalid} rows={4} maxLength={f.max ?? undefined} className={`${fieldClass} resize-none`} placeholder={f.placeholder} value={text} onChange={(e) => onChange(e.target.value)} />;
  }
  if (f.type === "dropdown") {
    return (
      <select aria-invalid={invalid} className={fieldClass} value={text} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select an option</option>
        {f.options.map((o, i) => <option key={i} value={o}>{o}</option>)}
      </select>
    );
  }
  if (f.type === "yes_no" || f.type === "single_choice") {
    const opts = f.type === "yes_no" ? ["Yes", "No"] : f.options;
    return (
      <div className="space-y-2">
        {opts.map((o, i) => (
          <label key={i} className="flex items-center gap-2.5 text-sm">
            <input type="radio" name={f.id} checked={text === o} onChange={() => onChange(o)} className="size-4 accent-[var(--accent)]" /> {o}
          </label>
        ))}
      </div>
    );
  }
  if (f.type === "multiple_choice") {
    return (
      <div className="space-y-2">
        {f.options.map((o, i) => (
          <label key={i} className="flex items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={list.includes(o)}
              onChange={(e) => onChange(e.target.checked ? [...list, o] : list.filter((x) => x !== o))}
              className="size-4 accent-[var(--accent)]"
            /> {o}
          </label>
        ))}
      </div>
    );
  }
  return (
    <input
      aria-invalid={invalid}
      type={INPUT_TYPE[f.type] ?? "text"}
      className={fieldClass}
      placeholder={f.placeholder}
      value={text}
      maxLength={f.type === "short_text" ? (f.max ?? undefined) : undefined}
      min={f.type === "number" ? (f.min ?? undefined) : undefined}
      max={f.type === "number" ? (f.max ?? undefined) : undefined}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

type Props = {
  form: FormDraft;
  /** "test" never saves anything. "live" calls onSubmit and follows the redirect, if any. */
  mode: "test" | "live";
  onSubmit?: (answers: Answers) => void | Promise<void>;
};

export function FormRenderer({ form, mode, onSubmit }: Props) {
  const [values, setValues] = useState<Answers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const a = form.afterSubmit;
  const redirect = a.mode === "redirect" && /^https?:\/\//i.test(a.redirectUrl);

  const accent = form.brand && isHexColor(form.brand.color) ? form.brand.color : DEFAULT_BRAND_COLOR;
  const logo = form.brand?.logoUrl ? safeLogoUrl(form.brand.logoUrl) : null;
  const shown = visibleFields(form.fields, values);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = validate(shown, values);
    setErrors(next);
    setFailed("");
    if (Object.keys(next).length) return;

    // Answers to questions that are hidden right now are not sent.
    const ids = new Set(shown.map((f) => f.id));
    const answers = Object.fromEntries(Object.entries(values).filter(([id]) => ids.has(id)));

    setBusy(true);
    try {
      await onSubmit?.(answers);
      setSubmitted(true);
      if (mode === "live" && redirect) setTimeout(() => window.location.assign(a.redirectUrl), 1200);
    } catch (err) {
      setFailed(err instanceof ClosedError ? err.message : "We couldn't send your response. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{ "--accent": accent } as React.CSSProperties}
      className="w-full rounded-3xl border border-black/[0.08] bg-white p-6 shadow-lg sm:p-10"
    >
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="mb-6 max-h-12 max-w-[10rem] object-contain" onError={(e) => { e.currentTarget.style.display = "none"; }} />
      )}
      {submitted ? (
        <div className="py-6 text-center">
          <CheckCircle2 className="mx-auto size-10 text-emerald-500" aria-hidden />
          {redirect ? (
            <>
              <h2 className="font-dela mt-4 text-2xl">{mode === "live" ? "Thank you!" : "Redirecting"}</h2>
              <p className="mt-2 break-all text-ink/70">
                {mode === "live" ? "Taking you to the next page." : `Respondents would now be sent to ${a.redirectUrl}.`}
              </p>
            </>
          ) : (
            <>
              <h2 className="font-dela mt-4 text-2xl">{a.heading}</h2>
              <p className="mt-2 text-ink/70">{a.message}</p>
              {a.nextStep && <p className="mt-3 text-sm text-ink/60">{a.nextStep}</p>}
            </>
          )}
          {mode === "test" && (
            <button
              type="button"
              onClick={() => { setSubmitted(false); setValues({}); setErrors({}); }}
              className="mt-6 rounded-full border border-black/[0.08] px-5 py-2.5 text-sm font-semibold hover:border-ink"
            >
              Fill in again
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h2 className="font-dela text-3xl">{form.name.trim() || "Untitled form"}</h2>
          {form.description && <p className="mt-2 text-ink/70">{form.description}</p>}

          <div className="mt-8 space-y-6">
            {shown.map((f) => {
              const grouped = f.type === "yes_no" || (CHOICE_TYPES.includes(f.type) && f.type !== "dropdown");
              const Wrapper = grouped ? "fieldset" : "label";
              const Title = grouped ? "legend" : "span";
              return (
                <div key={f.id}>
                  <Wrapper className="block">
                    <Title className="mb-1.5 block text-sm font-medium">
                      {f.label || "Untitled question"}
                      {f.required && <span className="ml-0.5 text-red-600" aria-hidden>*</span>}
                    </Title>
                    {f.helperText && <span className="mb-2 block text-sm text-ink/60">{f.helperText}</span>}
                    <Control
                      f={f}
                      value={values[f.id] ?? (f.type === "multiple_choice" ? [] : "")}
                      onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))}
                      invalid={!!errors[f.id]}
                    />
                  </Wrapper>
                  {errors[f.id] && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors[f.id]}</p>}
                </div>
              );
            })}
          </div>

          {form.fields.length === 0 && <p className="mt-8 text-sm text-ink/60">This form has no questions yet.</p>}
          {failed && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{failed}</p>}

          <button
            type="submit"
            disabled={busy}
            style={{ backgroundColor: accent, color: readableOn(accent) }}
            className="mt-8 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />} Submit
          </button>
          <p className="mt-6 text-xs text-ink/50">Powered by EventFlow Forms</p>
        </form>
      )}
    </div>
  );
}