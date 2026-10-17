"use client";

import { RotateCcw } from "lucide-react";
import { BRAND_COLORS, DEFAULT_BRAND_COLOR, isHexColor, readableOn, safeLogoUrl } from "@/lib/brand";
import { useFormEditor } from "./FormProvider";
import { Labeled, inputClass } from "./ui";

export function BrandFields() {
  const { form, update } = useFormEditor();
  const color = form.brand?.color && isHexColor(form.brand.color) ? form.brand.color : DEFAULT_BRAND_COLOR;
  const logoUrl = form.brand?.logoUrl ?? "";
  const logo = logoUrl ? safeLogoUrl(logoUrl) : null;
  const set = (patch: Partial<{ color: string; logoUrl: string }>) => update({ brand: { color, logoUrl, ...patch } });

  return (
    <>
      <div>
        <span className="mb-2 block text-sm font-medium">Accent colour</span>
        <div className="flex flex-wrap items-center gap-2">
          {BRAND_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              aria-label={c.name}
              aria-pressed={color.toLowerCase() === c.hex}
              onClick={() => set({ color: c.hex })}
              style={{ backgroundColor: c.hex }}
              className={`size-9 rounded-full ring-offset-2 transition ${color.toLowerCase() === c.hex ? "ring-2 ring-ink" : "hover:ring-2 hover:ring-black/20"}`}
            />
          ))}
          <label className="ml-1 flex items-center gap-2 text-sm text-ink/70">
            <input type="color" aria-label="Custom colour" value={color} onChange={(e) => set({ color: e.target.value })} className="size-9 cursor-pointer rounded-full border border-black/[0.12] bg-white p-0.5" />
            Custom
          </label>
        </div>
        <p className="mt-2 text-xs text-ink/60">Used for the Submit button, focus outlines and choice buttons on your public form.</p>
      </div>

      <Labeled label="Logo link (optional)" hint="Paste a direct link to an image (PNG, JPG or SVG). Uploading files will come with the full version.">
        <input type="url" className={inputClass} placeholder="https://yoursite.com/logo.png" value={logoUrl} onChange={(e) => set({ logoUrl: e.target.value })} />
      </Labeled>
      {logoUrl.trim() !== "" && !logo && <p role="alert" className="text-sm text-red-600">That doesn&apos;t look like a web link. It should start with https://</p>}

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-black/[0.08] bg-mist p-4">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="Your logo" className="max-h-10 max-w-[8rem] object-contain" onError={(e) => { e.currentTarget.style.display = "none"; }} />
        )}
        <span style={{ backgroundColor: color, color: readableOn(color) }} className="rounded-full px-5 py-2.5 text-sm font-semibold">Submit</span>
        <span className="text-xs text-ink/60">Preview</span>
        <button type="button" onClick={() => update({ brand: undefined })} className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-ink/70 hover:text-ink">
          <RotateCcw className="size-3.5" /> Reset
        </button>
      </div>
    </>
  );
}