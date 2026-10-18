"use client";

import { useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import FormRenderer from "@/components/forms/FormRenderer";
import type { FormDoc } from "@/lib/form-types";

export default function PreviewTab({ form, branding }: { form: FormDoc; branding: boolean }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const btn = (on: boolean) =>
    `inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
      on ? "bg-[#e3ebfb] text-[#14246b]" : "text-[#5b6478] hover:text-[#0b1437]"
    }`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-base text-[#5b6478]">
          Test mode — submissions here are validated but <strong className="text-[#0b1437]">not saved</strong>.
        </p>
        <div role="group" aria-label="Preview size" className="flex rounded-xl border border-[#e3e8f0] bg-white p-1 shadow-sm">
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} className={btn(device === "desktop")}>
            <Monitor className="size-4" aria-hidden /> Desktop
          </button>
          <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")} className={btn(device === "mobile")}>
            <Smartphone className="size-4" aria-hidden /> Mobile
          </button>
        </div>
      </div>

      <div className={`mx-auto mt-8 w-full ${device === "mobile" ? "max-w-[390px]" : "max-w-[46rem]"}`}>
        <FormRenderer key={`${form.id}-${device}`} form={form} preview branding={branding} />
      </div>
    </>
  );
}