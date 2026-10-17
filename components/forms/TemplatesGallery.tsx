"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, Loader2, Search, Sparkles } from "lucide-react";
import { FIELD_TYPE_LABELS } from "@/lib/ai-form";
import { createForm, draftFromTemplate } from "@/lib/form-store";
import { TEMPLATES } from "@/lib/templates";

export function TemplatesGallery() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Field types come from the same logic the editor uses, so the preview matches what you get.
  const items = useMemo(
    () => TEMPLATES.map((t) => ({ ...t, preview: draftFromTemplate(t.id).fields })),
    [],
  );

  const q = query.trim().toLowerCase();
  const visible = items.filter(
    (t) => !q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
  );

  async function use(id: string) {
    if (creating) return;
    setCreating(id);
    setError("");
    try {
      const { id: formId } = await createForm(id);
      router.push(`/forms/${formId}`);
    } catch {
      setError("We couldn't create the form. Please try again.");
      setCreating(null);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-dela text-3xl">Templates</h1>
          <p className="mt-2 max-w-md text-ink/70">
            Ready-made forms you can customise in the builder. Pick one and it&apos;s yours to edit.
          </p>
        </div>
        <Link
          href="/forms/new/ai"
          className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-sm font-semibold transition hover:border-ink"
        >
          <Sparkles className="size-4" /> Build with AI instead
        </Link>
      </div>

      <div className="relative mt-8 max-w-md">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink/50" />
        <input
          type="search"
          aria-label="Search templates"
          placeholder="Search templates"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border border-black/[0.08] bg-white py-2.5 pl-11 pr-4 text-sm outline-none placeholder:text-ink/40 focus:border-indigo focus:ring-4 focus:ring-indigo/10"
        />
      </div>

      {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {visible.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white px-6 py-14 text-center">
          <h2 className="font-semibold">No templates match</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink/70">
            Try a different word, or describe the form you need and we&apos;ll build it for you.
          </p>
          <Link href="/forms/new/ai" className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo">
            <Sparkles className="size-4" /> Build with AI
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((t) => {
            const open = openId === t.id;
            const busy = creating === t.id;
            return (
              <li key={t.id} className="rounded-2xl border border-black/[0.08] bg-white p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-semibold">{t.name}</h2>
                  <span className="shrink-0 text-xs text-ink/60">{t.preview.length} fields</span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink/70">{t.description}</p>

                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : t.id)}
                  aria-expanded={open}
                  aria-controls={`tpl-${t.id}`}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-indigo hover:underline"
                >
                  {open ? "Hide questions" : "See questions"}
                  <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>

                {open && (
                  <ul id={`tpl-${t.id}`} className="mt-3 space-y-1.5">
                    {t.preview.map((f, i) => (
                      <li key={i} className="flex items-center justify-between gap-3 rounded-lg bg-mist px-3 py-2 text-sm">
                        <span className="min-w-0 truncate">
                          {f.label}
                          {f.required && <span className="ml-1 text-red-600" aria-label="required">*</span>}
                        </span>
                        <span className="shrink-0 text-xs text-ink/50">{FIELD_TYPE_LABELS[f.type]}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={() => use(t.id)}
                  disabled={!!creating}
                  aria-busy={busy}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo disabled:opacity-60"
                >
                  {busy && <Loader2 className="size-4 animate-spin" />}
                  {busy ? "Creating" : "Use this template"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}