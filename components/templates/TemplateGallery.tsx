"use client";

/*
  Search + category chips + grid + preview modal, all in one drop-in component.
  Place at: components/templates/TemplateGallery.tsx

  Landing page:   <TemplateGallery limit={6} />
  /templates:     <TemplateGallery />
  Workspace:      <TemplateGallery onUse={(t) => createFormFromTemplate(t)} />
*/

import { useCallback, useMemo, useState } from "react";
import { LayoutGrid, Search } from "lucide-react";
import { CATEGORIES, TEMPLATES, type Template } from "@/lib/templates";
import TemplateCard from "./TemplateCard";
import TemplatePreviewModal from "./TemplatePreviewModal";

type Props = {
  /** Defaults to every template in lib/templates.ts */
  templates?: Template[];
  /** Show only the first N templates (landing page uses 6) */
  limit?: number;
  /** Workspace: called instead of navigating. Omit on public pages. */
  onUse?: (t: Template) => void;
  /** Public pages: where "Use template" links to */
  useHref?: (t: Template) => string;
  /** Override the grid columns, e.g. on pages that have a sidebar */
  gridClassName?: string;
};

const defaultHref = (t: Template) => `/signup?template=${t.id}`;

export default function TemplateGallery({
  templates = TEMPLATES,
  limit,
  onUse,
  useHref = defaultHref,
  gridClassName = "sm:grid-cols-2 lg:grid-cols-3",
}: Props) {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const close = useCallback(() => setActiveId(null), []);

  const base = useMemo(() => (limit ? templates.slice(0, limit) : templates), [templates, limit]);
  const chips = useMemo(
    () => ["All", ...CATEGORIES.filter((c) => base.some((t) => t.category === c))],
    [base],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return base.filter(
      (t) =>
        (category === "All" || t.category === category) &&
        (!q || `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(q)),
    );
  }, [base, category, query]);

  const active = base.find((t) => t.id === activeId) ?? null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="inline-flex items-center gap-2 text-xs text-[#5b6478]">
          <LayoutGrid className="size-4" aria-hidden /> {visible.length} templates
        </p>
        <label className="relative block w-full sm:w-72">
          <span className="sr-only">Search the collection</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9aa3b5]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the collection…"
            className="h-10 w-full rounded-lg border border-[#e3e8f0] bg-white pl-9 pr-3 text-sm outline-none transition placeholder:text-[#9aa3b5] focus:border-[#14246b]"
          />
        </label>
      </div>

      <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Template categories">
        {chips.map((c) => {
          const on = c === category;
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCategory(c)}
              className={`shrink-0 rounded-md px-3 py-2 text-xs font-medium transition ${
                on ? "bg-[#e3ebfb] text-[#14246b]" : "text-[#5b6478] hover:text-[#0b1437]"
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      {visible.length > 0 ? (
        <div className={`mt-8 grid gap-6 ${gridClassName}`}>
          {visible.map((t) => (
            <TemplateCard
              key={t.id}
              t={t}
              onPreview={() => setActiveId(t.id)}
              onUse={onUse}
              useHref={useHref(t)}
            />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-[#d9dfeb] bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-[#0b1437]">No templates match</p>
          <button
            type="button"
            onClick={() => {
              setCategory("All");
              setQuery("");
            }}
            className="mt-2 text-sm font-medium text-[#2a55d4] hover:underline"
          >
            Clear filters
          </button>
        </div>
      )}

      {active && (
        <TemplatePreviewModal
          key={active.id}
          t={active}
          onClose={close}
          onUse={
            onUse
              ? (tpl) => {
                  setActiveId(null);
                  onUse(tpl);
                }
              : undefined
          }
          useHref={useHref(active)}
        />
      )}
    </div>
  );
}