"use client";

/*
  Renders a form for people to fill in. Used by the Preview tab now and by your
  public form page later (pass `onSubmit` and leave `preview` off).
*/

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  FONTS,
  THEMES,
  isWebUrl,
  optionsFor,
  redirectTarget,
  validateAnswers,
  type Answers,
  type FormDoc,
  type FormField,
} from "@/lib/form-types";

type Props = {
  form: FormDoc;
  /** Test mode: validates, shows the result, never saves or redirects */
  preview?: boolean;
  /** false on plans without custom branding: the form keeps EventFlow's look */
  branding?: boolean;
  /** Live mode: save the response. Return a redirectUrl to override where people go next. */
    onSubmit?: (answers: Answers, extra?: { website?: string }) => Promise<{ redirectUrl?: string } | void>;
};

const inputCls =
  "h-12 w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] outline-none transition placeholder:text-[#9aa3b5] focus:border-[color:var(--accent)] focus:ring-2 focus:ring-black/10";

export default function FormRenderer({ form, preview = false, branding = true, onSubmit }: Props) {
  const theme = THEMES[branding ? form.theme : "navy"];
  const font = FONTS[branding ? form.font : "clean"];
  const showBrand = !branding || form.showLogo;
  const logo = branding && isWebUrl(form.logoUrl) ? form.logoUrl : "";
  const header = branding && isWebUrl(form.headerImageUrl) ? form.headerImageUrl : "";
  const background = branding && isWebUrl(form.backgroundImageUrl) ? form.backgroundImageUrl : "";

  const [answers, setAnswers] = useState<Answers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = (id: string, value: string | string[]) => {
    setAnswers((a) => ({ ...a, [id]: value }));
    setErrors((e) => {
      if (!e[id]) return e;
      const { [id]: _removed, ...rest } = e;
      return rest;
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const found = validateAnswers(form.fields, answers);
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please check the highlighted questions.");
      return;
    }

    if (preview) {
      const target = redirectTarget(form, answers);
      if (target) setNote(`In the live form, people would now be sent to ${target}`);
      else if (form.afterSubmit.mode !== "message")
        setNote("The redirect link isn't set up yet, so people would see the thank-you message.");
      setDone(true);
      return;
    }

        // Hidden trap field: real people never see or fill it in.
    const website =
      ((e.currentTarget as unknown as HTMLFormElement).elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";

    setBusy(true);
    try {
      const result = await onSubmit?.(answers, { website });
      const target = result?.redirectUrl || redirectTarget(form, answers);
      if (target) {
        window.location.assign(target);
        return;
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your response. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setAnswers({});
    setErrors({});
    setDone(false);
    setNote("");
    setError("");
  };

  const control = (f: FormField) => {
    const id = `q-${f.id}`;
    const v = answers[f.id];
    const text = typeof v === "string" ? v : "";
    const invalid = !!errors[f.id];
    const aria = { "aria-invalid": invalid, "aria-describedby": invalid ? `${id}-error` : undefined };

    switch (f.type) {
      case "textarea":
        return (
          <textarea
            id={id}
            rows={4}
            value={text}
            placeholder={f.placeholder}
            onChange={(e) => set(f.id, e.target.value)}
            className={`${inputCls} h-auto py-3`}
            {...aria}
          />
        );
      case "dropdown":
        return (
          <select id={id} value={text} onChange={(e) => set(f.id, e.target.value)} className={inputCls} {...aria}>
            <option value="">Select an option</option>
            {optionsFor(f).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        );
      case "single":
      case "yesno":
        return (
          <div role="radiogroup" aria-labelledby={`${id}-label`} className="space-y-2">
            {optionsFor(f).map((o) => (
              <label key={o} className="flex items-center gap-3 text-base text-[#0b1437]">
                <input
                  type="radio"
                  name={id}
                  checked={text === o}
                  onChange={() => set(f.id, o)}
                  style={{ accentColor: theme.accent }}
                  className="size-4"
                />
                {o}
              </label>
            ))}
          </div>
        );
      case "multiple": {
        const picked = Array.isArray(v) ? v : [];
        return (
          <div role="group" aria-labelledby={`${id}-label`} className="space-y-2">
            {optionsFor(f).map((o) => (
              <label key={o} className="flex items-center gap-3 text-base text-[#0b1437]">
                <input
                  type="checkbox"
                  checked={picked.includes(o)}
                  onChange={() => set(f.id, picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o])}
                  style={{ accentColor: theme.accent }}
                  className="size-4"
                />
                {o}
              </label>
            ))}
          </div>
        );
      }
      default: {
        const htmlType =
          f.type === "text" ? "text" : f.type === "number" ? "text" : f.type; // number checked in validation
        return (
          <input
            id={id}
            type={htmlType}
            inputMode={f.type === "number" ? "decimal" : undefined}
            value={text}
            placeholder={f.placeholder}
            onChange={(e) => set(f.id, e.target.value)}
            className={inputCls}
            {...aria}
          />
        );
      }
    }
  };

  const a = form.afterSubmit;

  return (
    <div
      style={
        {
          "--accent": theme.accent,
          fontFamily: font.body,
          ...(background
            ? { backgroundImage: `url(${background})`, backgroundSize: "cover", backgroundPosition: "center" }
            : {}),
        } as React.CSSProperties
      }
      className={background ? "rounded-2xl p-4 sm:p-8" : ""}
    >
      <div className="overflow-hidden rounded-2xl bg-white shadow-xl shadow-black/5 ring-1 ring-black/5">
        {header && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={header} alt="" referrerPolicy="no-referrer" className="h-40 w-full object-cover" />
        )}

        <div className="p-6 sm:p-10">
          {(showBrand || logo) && (
            <div className="mb-8">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="" referrerPolicy="no-referrer" className="h-10 w-auto" />
              ) : (
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-[#2a55d4] to-[#14246b]">
                    <span className="flex flex-col gap-[3px]" aria-hidden>
                      <span className="block h-[2px] w-4 rounded bg-white" />
                      <span className="block h-[2px] w-3 rounded bg-white" />
                      <span className="block h-[2px] w-4 rounded bg-white" />
                    </span>
                  </span>
                  <span className="leading-none">
                    <span className="block text-sm font-semibold text-[#0b1437]">EventFlow</span>
                    <span className="mt-0.5 block text-[11px] text-[#5b6478]">Forms</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {done ? (
            <div role="status" className="py-6 text-center">
              <CheckCircle2 className="mx-auto size-12" style={{ color: theme.accent }} aria-hidden />
              <h2 className="mt-5 text-3xl font-semibold text-[#0b1437]" style={{ fontFamily: font.heading }}>
                {a.heading || "Thank you!"}
              </h2>
              <p className="mt-3 text-base text-[#5b6478]">{a.message}</p>
              {a.nextStep && <p className="mt-4 text-base font-medium text-[#0b1437]">{a.nextStep}</p>}
              {note && <p className="mx-auto mt-6 max-w-md rounded-lg bg-[#eaf0fd] px-4 py-3 text-sm text-[#14246b]">{note}</p>}
              {preview && (
                <button type="button" onClick={reset} className="mt-6 text-sm font-medium text-[#14246b] underline">
                  Fill it out again
                </button>
              )}
            </div>
          ) : (
            <form noValidate onSubmit={submit}>
              <h1 className="text-3xl font-semibold leading-tight text-[#0b1437] sm:text-4xl" style={{ fontFamily: font.heading }}>
                {form.title || "Untitled form"}
              </h1>
              {form.description && <p className="mt-3 text-base text-[#5b6478]">{form.description}</p>}

              <div className="mt-8 space-y-6">
                {form.fields.map((f) =>
                  f.type === "heading" ? (
                    <div key={f.id} className="pt-2">
                      <h2 className="text-xl font-semibold text-[#0b1437]" style={{ fontFamily: font.heading }}>
                        {f.label}
                      </h2>
                      {f.description && <p className="mt-1 text-sm text-[#5b6478]">{f.description}</p>}
                    </div>
                  ) : (
                    <div key={f.id}>
                      <label
                        id={`q-${f.id}-label`}
                        htmlFor={`q-${f.id}`}
                        className="mb-2 block text-base font-medium text-[#0b1437]"
                      >
                        {f.label}
                        {f.required && <span className="ml-0.5 text-red-600">*</span>}
                      </label>
                      {f.description && <p className="-mt-1 mb-2 text-sm text-[#5b6478]">{f.description}</p>}
                      {control(f)}
                      {errors[f.id] && (
                        <p id={`q-${f.id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
                          {errors[f.id]}
                        </p>
                      )}
                    </div>
                  ),
                )}
              </div>

              {!preview && (
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="absolute -left-[9999px] size-px opacity-0"
                />
              )}

              {error && (
                <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                style={{ backgroundColor: theme.accent, color: theme.onAccent }}
                className="mt-8 inline-flex h-14 items-center rounded-xl px-8 text-base font-medium shadow-md transition hover:opacity-90 disabled:opacity-60"
              >
                {busy ? "Sending…" : form.submitText || "Submit"}
              </button>

              {showBrand && <p className="mt-8 text-sm text-[#5b6478]">Powered by EventFlow Forms</p>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}