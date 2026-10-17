"use client";

/*
  One template card: coloured thumbnail, meta, Preview + Use template.
  Place at: components/templates/TemplateCard.tsx
*/

import { ArrowRight, Eye } from "lucide-react";
import { questionCount, type Template } from "@/lib/templates";
import { Control, FormHeader, UseTemplate } from "./FormParts";

export function TemplateThumbnail({ t, onPreview }: { t: Template; onPreview: () => void }) {
  return (
    <div className={`relative aspect-[1/1.08] overflow-hidden p-4 ${t.theme.backdrop}`}>
      <div aria-hidden className={`pointer-events-none overflow-hidden rounded-lg shadow-sm ${t.theme.card}`}>
        <FormHeader t={t} compact />
        <div className="space-y-2.5 px-3.5 pb-4 pt-3">
          {t.fields.slice(0, 3).map((f) => (
            <Control key={f.id} f={f} t={t} compact />
          ))}
          <div
            className={`!mt-3.5 flex h-8 items-center justify-between rounded-md px-3 text-[10px] font-semibold ${t.theme.cta}`}
          >
            {t.ctaLabel} <ArrowRight className="size-3" />
          </div>
          {t.poweredBy && <p className="text-center text-[6px] opacity-50">Powered by EventFlow Forms</p>}
        </div>
      </div>
      <button
        type="button"
        onClick={onPreview}
        aria-label={`Preview ${t.name}`}
        className="absolute bottom-3 right-3 grid size-8 place-items-center rounded-full bg-white text-[#0b1437] shadow-md transition hover:scale-105"
      >
        <Eye className="size-4" />
      </button>
    </div>
  );
}

export default function TemplateCard({
  t,
  onPreview,
  onUse,
  useHref,
}: {
  t: Template;
  onPreview: () => void;
  /** Workspace: pass a handler. Public pages: omit it and `useHref` is used as a link. */
  onUse?: (t: Template) => void;
  useHref: string;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white">
      <TemplateThumbnail t={t} onPreview={onPreview} />
      <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#5b6478]">
          <span>{t.category}</span>
          <span>{questionCount(t)} questions</span>
        </div>
        <h3 className="mt-3 text-lg font-semibold tracking-tight text-[#0b1437]">{t.name}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#5b6478]">{t.description}</p>
        <div className="mt-auto flex items-center justify-between pt-6">
          <button
            type="button"
            onClick={onPreview}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#5b6478] transition hover:text-[#0b1437]"
          >
            <Eye className="size-4" /> Preview
          </button>
          <UseTemplate
            t={t}
            onUse={onUse}
            href={useHref}
            className="inline-flex items-center gap-2 rounded-md border border-[#e3e8f0] px-3.5 py-2 text-sm font-semibold text-[#0b1437] transition hover:border-[#14246b]"
          >
            Use template <ArrowRight className="size-3.5" />
          </UseTemplate>
        </div>
      </div>
    </article>
  );
}