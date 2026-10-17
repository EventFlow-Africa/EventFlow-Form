"use client";

import { ChevronDown, ChevronUp, Copy, MousePointerClick, Trash2 } from "lucide-react";
import { CHOICE_TYPES, FIELD_TYPE_LABELS } from "@/lib/ai-form";
import type { EditorField } from "@/lib/form-store";
import { useFormEditor } from "./FormProvider";

/** A static picture of the field (not a real input), safe to put inside a button. */
function FieldPreview({ field }: { field: EditorField }) {
  const box = "mt-3 block rounded-xl border border-black/[0.08] bg-mist px-4 py-2.5 text-sm text-ink/40";

  if (field.type === "yes_no") {
    return (
      <span className="mt-3 flex gap-2">
        {["Yes", "No"].map((o) => (
          <span key={o} className="rounded-full border border-black/[0.08] bg-mist px-4 py-1.5 text-sm text-ink/60">{o}</span>
        ))}
      </span>
    );
  }
  if (field.type === "dropdown") {
    return (
      <span className={`${box} flex items-center justify-between`}>
        Select an option <ChevronDown className="size-4" />
      </span>
    );
  }
  if (CHOICE_TYPES.includes(field.type)) {
    const round = field.type === "single_choice";
    return (
      <span className="mt-3 block space-y-2">
        {field.options.map((o, i) => (
          <span key={i} className="flex items-center gap-2.5 text-sm text-ink/70">
            <span className={`size-4 border border-black/25 ${round ? "rounded-full" : "rounded"}`} />
            {o || "Option"}
          </span>
        ))}
      </span>
    );
  }
  return <span className={box}>{field.placeholder || FIELD_TYPE_LABELS[field.type]}</span>;
}

export function Canvas() {
  const { form, update, selectedId, select, moveField, duplicateField, removeField } = useFormEditor();
  const iconBtn = "grid size-8 place-items-center rounded-lg text-ink/60 hover:bg-black/5 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="rounded-2xl border border-black/[0.08] bg-white p-6">
        <input
          aria-label="Form name"
          value={form.name}
          onChange={(e) => update({ name: e.target.value })}
          placeholder="Untitled form"
          className="font-dela w-full bg-transparent text-3xl outline-none placeholder:text-ink/30"
        />
        <textarea
          aria-label="Form description"
          value={form.description}
          onChange={(e) => update({ description: e.target.value })}
          rows={2}
          placeholder="Add a short description"
          className="mt-2 w-full resize-none bg-transparent text-ink/70 outline-none placeholder:text-ink/40"
        />
      </div>

      {form.fields.length === 0 && (
        <div className="rounded-2xl border border-dashed border-black/15 bg-white px-6 py-12 text-center">
          <MousePointerClick className="mx-auto size-6 text-indigo" aria-hidden />
          <p className="mt-3 font-semibold">Your form is empty</p>
          <p className="mt-1 text-sm text-ink/70">Pick a field type from the list to add your first question.</p>
        </div>
      )}

      <ul className="space-y-3">
        {form.fields.map((f, i) => {
          const selected = f.id === selectedId;
          return (
            <li key={f.id} className="group relative">
              <button
                type="button"
                onClick={() => select(f.id)}
                aria-pressed={selected}
                className={`block w-full rounded-2xl border bg-white p-5 text-left transition ${
                  selected ? "border-indigo ring-4 ring-indigo/10" : "border-black/[0.08] hover:border-ink/30"
                }`}
              >
                <span className="flex items-center gap-2 text-xs text-ink/60">
                  {FIELD_TYPE_LABELS[f.type]}
                  {f.required && <span className="font-medium text-red-600">· Required</span>}
                  {f.showIf && <span className="font-medium text-indigo">· Conditional</span>}
                </span>
                <span className="mt-1 block pr-32 font-medium">{f.label.trim() || "Untitled question"}</span>
                {f.helperText && <span className="mt-0.5 block text-sm text-ink/60">{f.helperText}</span>}
                <FieldPreview field={f} />
              </button>

              <div
                className={`absolute right-3 top-3 flex rounded-xl bg-white/90 transition focus-within:opacity-100 group-hover:opacity-100 ${
                  selected ? "opacity-100" : "opacity-0"
                }`}
              >
                <button type="button" className={iconBtn} onClick={() => moveField(f.id, -1)} disabled={i === 0} aria-label="Move up">
                  <ChevronUp className="size-4" />
                </button>
                <button type="button" className={iconBtn} onClick={() => moveField(f.id, 1)} disabled={i === form.fields.length - 1} aria-label="Move down">
                  <ChevronDown className="size-4" />
                </button>
                <button type="button" className={iconBtn} onClick={() => duplicateField(f.id)} aria-label="Duplicate field">
                  <Copy className="size-4" />
                </button>
                <button type="button" className={`${iconBtn} hover:!bg-red-50 hover:!text-red-600`} onClick={() => removeField(f.id)} aria-label="Delete field">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="pt-2">
        <span className="inline-flex rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white">Submit</span>
      </div>
    </div>
  );
}