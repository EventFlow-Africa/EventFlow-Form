"use client";

/*
  Full-size preview of a template. Nothing is saved or submitted.
  Place at: components/templates/TemplatePreviewModal.tsx
*/

import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { questionCount, type Template } from "@/lib/templates";
import Logo from "@/components/Logo";
import { Control, FormHeader, UseTemplate, type Value } from "./FormParts";

export default function TemplatePreviewModal({
  t,
  onClose,
  onUse,
  useHref,
}: {
  t: Template;
  onClose: () => void;
  onUse?: (t: Template) => void;
  useHref: string;
}) {
  const [values, setValues] = useState<Record<string, Value>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, boolean> = {};
    for (const f of t.fields) {
      if (!f.required) continue;
      const v = values[f.id];
      const empty = Array.isArray(v) ? v.length === 0 : !v || !v.trim();
      if (empty) next[f.id] = true;
    }
    setErrors(next);
    setDone(Object.keys(next).length === 0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-title"
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#e3e8f0] px-5 py-4">
          <div>
            <h2 id="preview-title" className="text-sm font-semibold text-[#0b1437]">
              {t.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#5b6478]">
              {t.category} · {questionCount(t)} questions · Template preview — no response is saved.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="grid size-8 shrink-0 place-items-center rounded-md text-[#5b6478] transition hover:bg-[#f6f8fc] hover:text-[#0b1437]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto bg-[#f6f8fc] p-5">
          <form
            noValidate
            onSubmit={submit}
            className={`mx-auto max-w-md overflow-hidden rounded-xl shadow-sm ${t.theme.card}`}
          >
            <FormHeader t={t} />
            <div className="space-y-5 px-8 pb-8 pt-6">
              {t.fields.map((f) => (
                <Control
                  key={f.id}
                  f={f}
                  t={t}
                  value={values[f.id]}
                  error={errors[f.id]}
                  onChange={(v) => {
                    setValues((s) => ({ ...s, [f.id]: v }));
                    setErrors((s) => ({ ...s, [f.id]: false }));
                    setDone(false);
                  }}
                />
              ))}
              <button
                type="submit"
                className={`flex h-12 w-full items-center justify-between rounded-lg px-5 text-sm font-semibold ${t.theme.cta}`}
              >
                {t.ctaLabel} <ArrowRight className="size-4" />
              </button>
              {/* Same footer as a real form: "Powered by" + the EventFlow logo, same size. */}
              <div className="mt-4 flex justify-center border-t border-current/10 pt-6">
                <span className="inline-flex items-center gap-2 text-sm opacity-70">
                  <span>Powered by</span>
                  <Logo tone={t.theme.card.includes("text-white") ? "light" : "dark"} href={null} heightClass="h-14" />
                </span>
              </div>
              {done && (
                <p role="status" className="text-center text-xs opacity-70">
                  Looks good. This is only a preview, so nothing was saved.
                </p>
              )}
              {t.poweredBy && <p className="text-center text-[10px] opacity-50">Powered by EventFlow Forms</p>}
            </div>
          </form>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-[#e3e8f0] px-5 py-3">
          <p className="text-xs text-[#5b6478]">New draft · Not published</p>
          <UseTemplate
            t={t}
            onUse={onUse}
            href={useHref}
            className="rounded-md bg-[#14246b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0b1437]"
          >
            Use template
          </UseTemplate>
        </div>
      </div>
    </div>
  );
}