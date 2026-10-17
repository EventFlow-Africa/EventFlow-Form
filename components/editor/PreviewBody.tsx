"use client";

import { useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { useFormEditor } from "./FormProvider";
import { FormRenderer } from "./FormRenderer";

export function PreviewBody() {
  const { form } = useFormEditor();
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

  return (
    <div className="bg-mist p-4 sm:p-8 lg:h-full lg:overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink/70">
          Test mode: submissions here are validated but <strong className="text-ink">not saved</strong>.
        </p>
        <div className="flex rounded-xl border border-black/[0.08] bg-white p-1" role="group" aria-label="Preview size">
          {([["desktop", Monitor, "Desktop"], ["mobile", Smartphone, "Mobile"]] as const).map(([d, Icon, label]) => (
            <button
              key={d}
              type="button"
              aria-pressed={device === d}
              onClick={() => setDevice(d)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium ${device === d ? "bg-indigo-soft text-indigo" : "text-ink/60 hover:text-ink"}`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>
      <div className={`mx-auto mt-6 w-full ${device === "mobile" ? "max-w-[24rem]" : "max-w-2xl"}`}>
        <FormRenderer form={form} mode="test" />
      </div>
    </div>
  );
}