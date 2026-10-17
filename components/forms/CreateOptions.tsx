"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2, PencilLine, Sparkles } from "lucide-react";
import { createForm } from "@/lib/form-store";
import { TEMPLATES } from "@/lib/templates";

export function CreateOptions() {
  const router = useRouter();
  const [creating, setCreating] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function start(templateId: string) {
    if (creating) return;
    setCreating(templateId);
    setError("");
    try {
      const { id } = await createForm(templateId);
      router.push(`/forms/${id}`);
    } catch {
      setError("We couldn't create the form. Please try again.");
      setCreating(null);
    }
  }

  return (
    <>
      <h1 className="font-dela text-3xl">Create a form</h1>
      <p className="mt-2 text-ink/70">Choose how you&apos;d like to start. You can edit everything afterwards.</p>

      {error && (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {/* AI */}
        <div className="relative overflow-hidden rounded-3xl bg-ink p-7 text-white">
          <div className="absolute -right-16 -top-16 size-48 rounded-full bg-lime/90" aria-hidden />
          <span className="relative grid size-11 place-items-center rounded-xl bg-white/10 text-lime">
            <Sparkles className="size-5" />
          </span>
          <h2 className="font-dela relative mt-6 text-2xl">Tell us what you need.</h2>
          <p className="relative mt-2 max-w-sm leading-relaxed text-white/70">
            Describe your form in plain language and AI will build the questions and structure for you.
          </p>
          <Link
            href="/forms/new/ai"
            className="relative mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-lime"
          >
            Build with AI <ArrowRight className="size-4" />
          </Link>
        </div>

        {/* Manual */}
        <div className="rounded-3xl border border-black/[0.08] bg-white p-7">
          <span className="grid size-11 place-items-center rounded-xl bg-indigo-soft text-indigo">
            <PencilLine className="size-5" />
          </span>
          <h2 className="font-dela mt-6 text-2xl">Start from scratch.</h2>
          <p className="mt-2 max-w-sm leading-relaxed text-ink/70">
            Choose your fields and build your form exactly the way you want.
          </p>
          <button
            type="button"
            onClick={() => start("blank")}
            disabled={!!creating}
            aria-busy={creating === "blank"}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo disabled:opacity-60"
          >
            {creating === "blank" ? <Loader2 className="size-4 animate-spin" /> : null}
            {creating === "blank" ? "Creating" : "Build manually"}
            {creating !== "blank" && <ArrowRight className="size-4" />}
          </button>
        </div>
      </div>

      {/* Templates */}
      <h2 className="font-dela mt-14 text-2xl">Start from a template</h2>
      <p className="mt-2 text-ink/70">Ready-made structures you can customise in the builder.</p>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((t) => {
          const busy = creating === t.id;
          const preview = t.fields.slice(0, 3).join(" · ");
          const more = t.fields.length - 3;
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => start(t.id)}
                disabled={!!creating}
                aria-busy={busy}
                className="flex h-full w-full flex-col rounded-2xl border border-black/[0.08] bg-white p-5 text-left transition hover:border-ink/30 hover:shadow-md disabled:opacity-60"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="text-lg font-semibold">{t.name}</span>
                  {busy && <Loader2 className="size-4 shrink-0 animate-spin text-indigo" />}
                </span>
                <span className="mt-1 text-sm leading-relaxed text-ink/70">{t.description}</span>
                <span className="mt-auto pt-5 text-xs text-ink/60">
                  {preview}
                  {more > 0 ? ` +${more} more` : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}