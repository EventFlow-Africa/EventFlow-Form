"use client";

import { Plus, X } from "lucide-react";
import { CATEGORIES, CHOICE_TYPES, FIELD_TYPES, FIELD_TYPE_LABELS, type Category, type FieldType } from "@/lib/ai-form";
import { choicesOf, possibleSources } from "@/lib/conditions";
import type { EditorField } from "@/lib/form-store";
import { useFormEditor } from "./FormProvider";
import { Labeled, Switch, inputClass } from "./ui";

const TABS = [
  { id: "field", label: "Field" },
  { id: "form", label: "Form" },
  { id: "after", label: "After submit" },
] as const;

const TEXT_LIKE: FieldType[] = ["short_text", "long_text", "email", "phone", "number", "url"];

export function Inspector() {
  const { panel, setPanel } = useFormEditor();
  return (
    <div className="p-4">
      <div role="tablist" aria-label="Settings panel" className="flex rounded-xl bg-mist p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={panel === t.id}
            onClick={() => setPanel(t.id)}
            className={`flex-1 rounded-lg px-2 py-2 text-sm font-medium transition ${
              panel === t.id ? "bg-white shadow-sm" : "text-ink/60 hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-5 space-y-4" role="tabpanel">
        {panel === "field" && <FieldPanel />}
        {panel === "form" && <FormPanel />}
        {panel === "after" && <AfterPanel />}
      </div>
    </div>
  );
}

function FieldPanel() {
  const { form, selectedId, updateField } = useFormEditor();
  const field = form.fields.find((f) => f.id === selectedId);

  if (!field) {
    return <p className="rounded-xl bg-mist p-4 text-sm text-ink/70">Select a field to edit it, or add one from the list.</p>;
  }

  const set = (patch: Partial<EditorField>) => updateField(field.id, patch);
  const isChoice = CHOICE_TYPES.includes(field.type);

  return (
    <>
      <Labeled label="Question">
        <input className={inputClass} value={field.label} onChange={(e) => set({ label: e.target.value })} />
      </Labeled>
      <Labeled label="Description / helper text">
        <textarea className={`${inputClass} resize-none`} rows={2} value={field.helperText} onChange={(e) => set({ helperText: e.target.value })} />
      </Labeled>
      {TEXT_LIKE.includes(field.type) && (
        <Labeled label="Placeholder">
          <input className={inputClass} value={field.placeholder} onChange={(e) => set({ placeholder: e.target.value })} />
        </Labeled>
      )}
      <Labeled label="Field type">
        <select
          className={inputClass}
          value={field.type}
          onChange={(e) => {
            const type = e.target.value as FieldType;
            const needsOptions = CHOICE_TYPES.includes(type) && field.options.length < 2;
            set({ type, options: needsOptions ? ["Option 1", "Option 2"] : field.options });
          }}
        >
          {FIELD_TYPES.map((t) => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}
        </select>
      </Labeled>

      {isChoice && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Options</legend>
          <div className="space-y-2">
            {field.options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input
                  aria-label={`Option ${i + 1}`}
                  className={inputClass}
                  value={o}
                  onChange={(e) => set({ options: field.options.map((x, j) => (j === i ? e.target.value : x)) })}
                />
                <button
                  type="button"
                  aria-label={`Remove option ${i + 1}`}
                  disabled={field.options.length <= 2}
                  onClick={() => set({ options: field.options.filter((_, j) => j !== i) })}
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-ink/60 hover:bg-black/5 disabled:opacity-30"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => set({ options: [...field.options, `Option ${field.options.length + 1}`] })}
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo hover:underline"
          >
            <Plus className="size-4" /> Add option
          </button>
        </fieldset>
      )}

      <Bounds field={field} set={set} />
      <Switch label="Required" checked={field.required} onChange={(required) => set({ required })} />
      <ShowIf field={field} set={set} />
    </>
  );
}

function FormPanel() {
  const { form, update } = useFormEditor();
  return (
    <>
      <Labeled label="Form name">
        <input className={inputClass} value={form.name} onChange={(e) => update({ name: e.target.value })} />
      </Labeled>
      <Labeled label="Description">
        <textarea className={`${inputClass} resize-none`} rows={3} value={form.description} onChange={(e) => update({ description: e.target.value })} />
      </Labeled>
      <Labeled label="Category">
        <select className={inputClass} value={form.category} onChange={(e) => update({ category: e.target.value as Category })}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Labeled>
    </>
  );
}

export function AfterPanel() {
  const { form, update } = useFormEditor();
  const a = form.afterSubmit;
  const set = (patch: Partial<typeof a>) => update({ afterSubmit: { ...a, ...patch } });
  const modes = [
    { id: "message", label: "Show a thank-you message" },
    { id: "redirect", label: "Redirect to a URL" },
  ] as const;

  return (
    <>
      <div role="radiogroup" aria-label="After someone submits" className="space-y-2">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={a.mode === m.id}
            onClick={() => set({ mode: m.id })}
            className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition ${
              a.mode === m.id ? "border-indigo bg-indigo-soft" : "border-black/[0.12] bg-white hover:border-ink/40"
            }`}
          >
            <span className={`grid size-4 shrink-0 place-items-center rounded-full border ${a.mode === m.id ? "border-indigo" : "border-black/30"}`}>
              {a.mode === m.id && <span className="size-2 rounded-full bg-indigo" />}
            </span>
            {m.label}
          </button>
        ))}
      </div>

      {a.mode === "message" ? (
        <>
          <Labeled label="Heading">
            <input className={inputClass} value={a.heading} onChange={(e) => set({ heading: e.target.value })} />
          </Labeled>
          <Labeled label="Confirmation message">
            <textarea className={`${inputClass} resize-none`} rows={3} value={a.message} onChange={(e) => set({ message: e.target.value })} />
          </Labeled>
          <Labeled label="Next step (optional)">
            <input className={inputClass} placeholder="e.g. Check your inbox for a confirmation email." value={a.nextStep} onChange={(e) => set({ nextStep: e.target.value })} />
          </Labeled>
        </>
      ) : (
        <Labeled label="Redirect link" hint="People are sent here right after they submit. Start with https://">
          <input className={inputClass} type="url" placeholder="https://yourevent.com" value={a.redirectUrl} onChange={(e) => set({ redirectUrl: e.target.value })} />
        </Labeled>
      )}
    </>
  );
}

type SetField = (patch: Partial<EditorField>) => void;

/** Length limits for text questions, value limits for number questions. */
function Bounds({ field, set }: { field: EditorField; set: SetField }) {
  const text = field.type === "short_text" || field.type === "long_text";
  if (!text && field.type !== "number") return null;
  const parse = (v: string) => {
    if (v.trim() === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      <Labeled label={text ? "Min characters" : "Minimum value"}>
        <input type="number" min={text ? 0 : undefined} className={inputClass} value={field.min ?? ""} onChange={(e) => set({ min: parse(e.target.value) })} />
      </Labeled>
      <Labeled label={text ? "Max characters" : "Maximum value"}>
        <input type="number" min={text ? 1 : undefined} className={inputClass} value={field.max ?? ""} onChange={(e) => set({ max: parse(e.target.value) })} />
      </Labeled>
    </div>
  );
}

/** Show a question only when an earlier choice question has a certain answer. */
function ShowIf({ field, set }: { field: EditorField; set: SetField }) {
  const { form } = useFormEditor();
  const index = form.fields.findIndex((f) => f.id === field.id);
  const sources = possibleSources(form.fields, index);
  const c = field.showIf;

  if (!c && sources.length === 0) {
    return <p className="text-xs leading-relaxed text-ink/60">To show this question only for certain answers, add a choice or Yes / No question above it first.</p>;
  }

  const src = c ? sources.find((s) => s.id === c.fieldId) : undefined;
  const options = src ? choicesOf(src) : [];

  return (
    <div className="space-y-3">
      <Switch
        label="Show only if…"
        checked={!!c}
        onChange={(on) =>
          set({ showIf: on ? { fieldId: sources[0].id, equals: choicesOf(sources[0])[0] ?? "" } : null })
        }
      />
      {c && (
        <>
          <Labeled label="This question">
            <select
              className={inputClass}
              value={src ? src.id : ""}
              onChange={(e) => {
                const next = sources.find((s) => s.id === e.target.value);
                if (next) set({ showIf: { fieldId: next.id, equals: choicesOf(next)[0] ?? "" } });
              }}
            >
              <option value="" disabled>Choose a question</option>
              {sources.map((s) => <option key={s.id} value={s.id}>{s.label.trim() || "Untitled question"}</option>)}
            </select>
          </Labeled>
          <Labeled label="Is answered with">
            <select
              className={inputClass}
              value={options.includes(c.equals) ? c.equals : ""}
              onChange={(e) => set({ showIf: { fieldId: c.fieldId, equals: e.target.value } })}
            >
              <option value="" disabled>Choose an answer</option>
              {options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Labeled>
        </>
      )}
    </div>
  );
}