"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, Eye, Loader2, Rocket } from "lucide-react";
import { StatusBadge } from "@/components/forms/StatusBadge";
import { useFormEditor } from "./FormProvider";

const TABS = [
  { label: "Edit", path: "" },
  { label: "Preview", path: "/preview" },
  { label: "Responses", path: "/responses" },
  { label: "Check-in", path: "/check-in" },
  { label: "Settings", path: "/settings" },
];

export function EditorHeader() {
  const { form, saveState, togglePublish } = useFormEditor();
  const pathname = usePathname();
  const [error, setError] = useState("");
  const base = `/forms/${form.id}`;
  const published = form.status === "published";

  return (
    <header className="shrink-0 border-b border-black/[0.08] bg-mist">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Link href="/forms" aria-label="Back to all forms" className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-black/5">
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="min-w-0 truncate font-semibold">{form.name.trim() || "Untitled form"}</h1>
        <StatusBadge status={form.status} />

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-sm text-ink/60 sm:flex" aria-live="polite">
            {saveState === "saving" && <><Loader2 className="size-3.5 animate-spin" /> Saving</>}
            {saveState === "saved" && <><Check className="size-3.5" /> Saved</>}
          </span>
          <Link
            href={`${base}/preview`}
            className="hidden items-center gap-2 rounded-full border border-black/[0.08] bg-white px-4 py-2 text-sm font-semibold transition hover:border-ink sm:inline-flex"
          >
            <Eye className="size-4" /> Preview
          </Link>
          <button
            type="button"
            onClick={() => setError(togglePublish() ?? "")}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition ${
              published ? "border border-black/[0.08] bg-white hover:border-ink" : "bg-ink text-white hover:bg-indigo"
            }`}
          >
            {!published && <Rocket className="size-4" />}
            {published ? "Unpublish" : "Publish"}
          </button>
        </div>
      </div>

      <nav aria-label="Form sections" className="flex gap-6 overflow-x-auto px-4 sm:px-6">
        {TABS.map((t) => {
          const active = t.path === "" ? pathname === base : pathname.startsWith(base + t.path);
          return (
            <Link
              key={t.label}
              href={base + t.path}
              aria-current={active ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 py-3 text-sm font-medium transition ${
                active ? "border-ink text-ink" : "border-transparent text-ink/60 hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {error && (
        <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700 sm:px-6">
          {error}
        </p>
      )}
    </header>
  );
}