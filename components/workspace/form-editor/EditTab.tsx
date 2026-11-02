"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, X } from "lucide-react";
import { ICONS } from "@/components/forms/field-icons";
import { DESIGN_LIST } from "@/lib/form-designs";
import {
  ADDRESS_PARTS, FIELD_GROUPS, FONTS, NAME_PARTS, PURPOSES, THEMES, TYPE_LABEL, hasOptions, isComposite,
  kindGroup, newField, optionsFor, takesPlaceholder,
  type FieldType, type FontId, type FormDoc, type FormField, type ThemeId, convertFieldType
} from "@/lib/form-types";
import type { Capabilities } from "@/lib/plans";
import AfterSubmitFields from "./AfterSubmitFields";
import MediaUpload from "./MediaUpload";
import { SelectBox, Switch, TextArea, TextInput, UpgradeNote } from "./controls";

type Update = (fn: (f: FormDoc) => FormDoc) => void;

/* ---------- what a question looks like on the canvas ---------- */

function FieldPreview({ f }: { f: FormField }) {
    if (f.type === "name" || f.type === "address") {
    const meta: { id: string; label: string }[] = f.type === "name" ? NAME_PARTS : ADDRESS_PARTS;
    const chosen = meta.filter((p) => f.parts.includes(p.id));
    return (
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {chosen.length === 0 && <p className="text-sm text-red-600">Choose at least one part in the settings panel.</p>}
        {chosen.map((p) => (
          <div key={p.id} className={p.id === "street" ? "sm:col-span-2" : ""}>
            <div className="h-10 rounded-lg border border-dashed border-[#e3e8f0] bg-[#f7f9fd]" />
            <p className="mt-1 text-xs text-[#5b6478]">{p.label}</p>
          </div>
        ))}
      </div>
    );
  }
  if (f.type === "heading") {
    return f.description ? <p className="mt-1 text-sm text-[#5b6478]">{f.description}</p> : null;
  }
  if (f.type === "yesno" || hasOptions(f.type)) {
    const opts = optionsFor(f);
    return (
      <ul className="mt-3 space-y-1.5 text-sm text-[#5b6478]">
        {opts.slice(0, 4).map((o) => (
          <li key={o} className="flex items-center gap-2">
            <span className={`size-3.5 border border-[#c5cde0] ${f.type === "multiple" ? "rounded" : "rounded-full"}`} />
            {o}
          </li>
        ))}
        {opts.length > 4 && <li>+ {opts.length - 4} more</li>}
        {f.allowOther && hasOptions(f.type) && (
          <li className="flex items-center gap-2">
            <span className={`size-3.5 border border-[#c5cde0] ${f.type === "multiple" ? "rounded" : "rounded-full"}`} />
            {f.otherLabel?.trim() || "Other"} <span className="text-[#9aa3b5]">(with a text box)</span>
          </li>
        )}
      </ul>
    );
  }
  return (
    <div className="mt-3 rounded-lg border border-dashed border-[#e3e8f0] bg-[#f7f9fd] px-4 py-3 text-sm text-[#9aa3b5]">
      {f.placeholder || (f.type === "date" ? "Pick a date" : TYPE_LABEL[f.type])}
    </div>
  );
}

/* ---------- right panel: Field ---------- */
function PartsPicker({ field, onChange }: { field: FormField; onChange: (patch: Partial<FormField>) => void }) {
  const all: { id: string; label: string }[] = field.type === "name" ? NAME_PARTS : ADDRESS_PARTS;
  const toggle = (id: string) => {
    const on = field.parts.includes(id);
    onChange({ parts: all.map((p) => p.id).filter((p) => (p === id ? !on : field.parts.includes(p))) });
  };

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-[#0b1437]">
        {field.type === "name" ? "Name parts to collect" : "Address parts to collect"}
      </legend>
      <div className="space-y-2">
        {all.map((p) => (
          <label
            key={p.id}
            className="flex items-center gap-3 rounded-xl border border-[#e3e8f0] bg-white px-4 py-2.5 text-[15px] text-[#0b1437]"
          >
            <input
              type="checkbox"
              checked={field.parts.includes(p.id)}
              onChange={() => toggle(p.id)}
              className="size-4 accent-[#14246b]"
            />
            {p.label}
          </label>
        ))}
      </div>
      {field.parts.length === 0 && <p className="mt-2 text-xs text-red-600">Choose at least one part.</p>}
      {field.type === "address" && (
        <p className="mt-2 text-xs text-[#5b6478]">
          Countries, states and LGAs load automatically. LGA is for Nigeria. Without a Country part, the form assumes Nigeria.
        </p>
      )}
    </fieldset>
  );
}

function FieldPanel({
  field,
  onChange,
  onClose,
}: {
  field: FormField;
  onChange: (patch: Partial<FormField>) => void;
  onClose: () => void;
}) {
  const setOption = (i: number, value: string) =>
    onChange({ options: field.options.map((o, j) => (j === i ? value : o)) });

  // const changeType = (type: FieldType) => {
  //   const patch: Partial<FormField> = { type };
  //   if (hasOptions(type) && field.options.filter((o) => o.trim()).length < 2) patch.options = ["Option 1", "Option 2"];
  //   onChange(patch);
  // };

  const changeType = (type: FieldType) => onChange(convertFieldType(field, type));
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5b6478]">{TYPE_LABEL[field.type]}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close field settings"
          className="grid size-8 place-items-center rounded-md text-[#0b1437] transition hover:bg-[#f6f8fc]"
        >
          <X className="size-4" />
        </button>
      </div>

      <TextInput
        label={field.type === "heading" ? "Heading text" : "Question"}
        value={field.label}
        onChange={(e) => onChange({ label: e.target.value })}
      />
      <TextArea
        label={field.type === "heading" ? "Short text under the heading (optional)" : "Description / helper text"}
        value={field.description}
        onChange={(e) => onChange({ description: e.target.value })}
      />
            {isComposite(field.type) && <PartsPicker field={field} onChange={onChange} />}
      {takesPlaceholder(field.type) && (
        <TextInput
          label="Placeholder"
          value={field.placeholder}
          onChange={(e) => onChange({ placeholder: e.target.value })}
        />
      )}

      {hasOptions(field.type) && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-[#0b1437]">Options</legend>
          <ul className="space-y-2">
            {field.options.map((o, i) => (
              <li key={i} className="flex items-center gap-2">
                <input
                  aria-label={`Option ${i + 1}`}
                  value={o}
                  onChange={(e) => setOption(i, e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-[15px] text-[#0b1437] shadow-sm outline-none focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10"
                />
                <button
                  type="button"
                  onClick={() => onChange({ options: field.options.filter((_, j) => j !== i) })}
                  disabled={field.options.length <= 2}
                  aria-label={`Remove option ${i + 1}`}
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-[#5b6478] transition hover:bg-[#f6f8fc] hover:text-red-600 disabled:opacity-40"
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onChange({ options: [...field.options, `Option ${field.options.length + 1}`] })}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#14246b] hover:underline"
          >
            <Plus className="size-4" aria-hidden /> Add option
          </button>
        </fieldset>
      )}

      {hasOptions(field.type) && (
        <div className="space-y-3">
          <Switch
            label="Add an “Other” choice"
            checked={field.allowOther === true}
            onChange={(v) => onChange({ allowOther: v })}
            hint="Shows a text box when picked, so people can type their own answer without another question."
          />
          {field.allowOther && (
            <TextInput
              label="Name of that choice"
              maxLength={40}
              placeholder="Other"
              value={field.otherLabel ?? ""}
              onChange={(ev) => onChange({ otherLabel: ev.target.value })}
              hint="For example Other, Custom or Something else."
            />
          )}
        </div>
      )}

      {kindGroup(field.type).length > 1 && (
        <SelectBox label="Field type" value={field.type} onChange={(e) => changeType(e.target.value as FieldType)}>
          {kindGroup(field.type).map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </SelectBox>
      )}
      {field.type !== "heading" && (
        <Switch
          label="Required"
          checked={field.required}
          onChange={(v) => onChange({ required: v })}
          hint={isComposite(field.type) ? "When required, every selected part must be filled in, except the middle name." : undefined}
        />
      )}
    </div>
  );
}

function FormPanel({ form, update, caps }: { form: FormDoc; update: Update; caps: Capabilities }) {
  const set = (patch: Partial<FormDoc>) => update((f) => ({ ...f, ...patch }));

  return (
    <div className="space-y-5">
      <TextInput label="Form title" value={form.title} onChange={(e) => set({ title: e.target.value })} />
      <TextArea label="Description" value={form.description} onChange={(e) => set({ description: e.target.value })} />
      <SelectBox label="Purpose" value={form.purpose} onChange={(e) => set({ purpose: e.target.value })}>
        {PURPOSES.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </SelectBox>
      <TextInput label="Submit button text" value={form.submitText} onChange={(e) => set({ submitText: e.target.value })} />
      <Switch
        label="Show EventFlow logo"
        checked={form.showLogo || !caps.branding}
        disabled={!caps.branding}
        onChange={(v) => set({ showLogo: v })}
        hint={!caps.branding ? "Free forms always show the EventFlow logo." : undefined}
      />
      <Switch
        label="Show icons beside questions"
        checked={form.showIcons}
        onChange={(v) => set({ showIcons: v })}
        hint="A small icon next to each question, like a phone for phone numbers."
      />

      <div className="space-y-5 border-t border-[#e3e8f0] pt-5">
        <h3 className="text-lg font-semibold tracking-tight text-[#0b1437]">Design &amp; layout</h3>
        {!caps.branding && <UpgradeNote plan="Builder" />}
                <SelectBox
          label="Template design"
          disabled={!caps.branding}
          value={form.designId}
          onChange={(e) => set({ designId: e.target.value })}
          hint="Colours, page background and header from a template. Choose Standard for the plain look. While a design is on, it replaces the Theme colour below."
        >
          <option value="">Standard</option>
          {DESIGN_LIST.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </SelectBox>
        {form.designId && caps.branding && (
          <>
            <TextInput
              label="Small label above the title"
              maxLength={80}
              value={form.kicker}
              onChange={(e) => set({ kicker: e.target.value })}
            />
            <TextInput
              label="Tagline"
              maxLength={120}
              value={form.tagline}
              onChange={(e) => set({ tagline: e.target.value })}
            />
          </>
        )}
        <MediaUpload
          formId={form.id}
          kind="logo"
          label="Logo image"
          hint={
            form.headerImageUrl && !form.logoUrl
              ? "Remove the header image to add a logo."
              : "Shown at the top of your form instead of the EventFlow logo. You can use a logo or a header image, not both."
          }
          value={form.logoUrl}
          disabled={!caps.branding || (!!form.headerImageUrl && !form.logoUrl)}
          onChange={(url) => set({ logoUrl: url })}
        />
        <MediaUpload
          formId={form.id}
          kind="header"
          label="Header image"
          hint={
            form.logoUrl && !form.headerImageUrl
              ? "Remove the logo to add a header image."
              : "A banner across the full top of your form. Its height follows the image. You can use a header image or a logo, not both."
          }
          value={form.headerImageUrl}
          disabled={!caps.branding || (!!form.logoUrl && !form.headerImageUrl)}
          onChange={(url) => set({ headerImageUrl: url })}
        />
        <MediaUpload
          formId={form.id}
          kind="background"
          label="Background image"
          hint="A subtle image behind the whole form page."
          value={form.backgroundImageUrl}
          disabled={!caps.branding}
          onChange={(url) => set({ backgroundImageUrl: url })}
        />

        <div>
          <p id="theme-label" className="mb-2 text-sm font-medium text-[#0b1437]">
            Theme
          </p>
          <div role="radiogroup" aria-labelledby="theme-label" className="flex gap-3">
            {(Object.keys(THEMES) as ThemeId[]).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={form.theme === id}
                aria-label={THEMES[id].label}
                title={THEMES[id].label}
                disabled={!caps.branding}
                onClick={() => set({ theme: id })}
                style={{ backgroundColor: THEMES[id].accent }}
                className={`size-11 rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  form.theme === id ? "ring-2 ring-[#2a55d4] ring-offset-2" : ""
                }`}
              />
            ))}
          </div>
        </div>

        <SelectBox
          label="Typography"
          disabled={!caps.branding}
          value={form.font}
          onChange={(e) => set({ font: e.target.value as FontId })}
        >
          {(Object.keys(FONTS) as FontId[]).map((id) => (
            <option key={id} value={id}>
              {FONTS[id].label}
            </option>
          ))}
        </SelectBox>
      </div>
    </div>
  );
}

/* ---------- the tab ---------- */

const PANEL_TABS = [
  { id: "field", label: "Field" },
  { id: "form", label: "Form" },
  { id: "after", label: "After submit" },
] as const;

export default function EditTab({
  form,
  update,
  caps,
  emailProviderConnected,
  selectedId,
  setSelectedId,
}: {
  form: FormDoc;
  update: Update;
  caps: Capabilities;
  emailProviderConnected: boolean;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
}) {
  const [panelTab, setPanelTab] = useState<(typeof PANEL_TABS)[number]["id"]>("field");
  const [undo, setUndo] = useState<{ field: FormField; index: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selected = form.fields.find((f) => f.id === selectedId) ?? null;

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);

  const focusField = (id: string) => {
    setSelectedId(id);
    setPanelTab("field");
    requestAnimationFrame(() => {
      const wide = window.matchMedia("(min-width: 1280px)").matches;
      const el = wide ? document.getElementById(`field-${id}`) : panelRef.current;
      el?.scrollIntoView({ behavior: "smooth", block: wide ? "nearest" : "start" });
    });
  };

  const updateField = (id: string, patch: Partial<FormField>) =>
    update((f) => ({ ...f, fields: f.fields.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const add = (type: FieldType) => {
    const nf = newField(type);
    update((f) => ({ ...f, fields: [...f.fields, nf] }));
    focusField(nf.id);
  };

  const move = (id: string, dir: -1 | 1) =>
    update((f) => {
      const i = f.fields.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= f.fields.length) return f;
      const fields = [...f.fields];
      [fields[i], fields[j]] = [fields[j], fields[i]];
      return { ...f, fields };
    });

  const duplicate = (field: FormField) => {
    const copy: FormField = { ...field, id: crypto.randomUUID(), options: [...field.options] };
    update((f) => {
      const i = f.fields.findIndex((x) => x.id === field.id);
      const fields = [...f.fields];
      fields.splice(i + 1, 0, copy);
      return { ...f, fields };
    });
    focusField(copy.id);
  };

  const remove = (field: FormField) => {
    const index = form.fields.findIndex((x) => x.id === field.id);
    update((f) => ({ ...f, fields: f.fields.filter((x) => x.id !== field.id) }));
    if (selectedId === field.id) setSelectedId(null);
    setUndo({ field, index });
  };

  const restore = () => {
    if (!undo) return;
    const { field, index } = undo;
    update((f) => {
      const fields = [...f.fields];
      fields.splice(Math.min(index, fields.length), 0, field);
      return { ...f, fields };
    });
    setSelectedId(field.id);
    setUndo(null);
  };

  const iconBtn =
    "grid size-8 place-items-center rounded-md text-[#5b6478] transition hover:bg-[#f6f8fc] hover:text-[#0b1437] disabled:opacity-30";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem] 2xl:grid-cols-[13rem_minmax(0,1fr)_21rem]">
      {/* Add a question */}
      <section aria-labelledby="add-title" className="xl:col-span-2 2xl:col-span-1">
        <h2 id="add-title" className="sr-only">
          Add a question
        </h2>
        <div className="flex flex-wrap gap-x-8 gap-y-4 2xl:block 2xl:space-y-6">
          {FIELD_GROUPS.map((g) => (
            <div key={g.title}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#5b6478]">{g.title}</p>
              <div className="flex flex-wrap gap-2 2xl:flex-col 2xl:gap-1">
                {g.types.map((t) => {
                  const Icon = ICONS[t];
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => add(t)}
                      className="inline-flex items-center gap-2.5 rounded-lg border border-[#e3e8f0] bg-white px-3 py-2 text-sm text-[#0b1437] transition hover:border-[#14246b] 2xl:w-full 2xl:border-transparent 2xl:bg-transparent 2xl:py-2.5 2xl:hover:bg-white"
                    >
                      <Icon className="size-[18px] text-[#5b6478]" aria-hidden /> {TYPE_LABEL[t]}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Canvas */}
      <section aria-label="Your form" className="min-w-0">
        <div className="rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-sm sm:p-8">
          <label className="sr-only" htmlFor="form-title">
            Form title
          </label>
          <input
            id="form-title"
            value={form.title}
            placeholder="Untitled form"
            onChange={(e) => update((f) => ({ ...f, title: e.target.value }))}
            className="w-full bg-transparent text-3xl font-semibold tracking-tight text-[#0b1437] outline-none placeholder:text-[#9aa3b5]"
          />
          <label className="sr-only" htmlFor="form-description">
            Form description
          </label>
          <textarea
            id="form-description"
            rows={2}
            value={form.description}
            placeholder="Add a short description"
            onChange={(e) => update((f) => ({ ...f, description: e.target.value }))}
            className="mt-2 w-full resize-none bg-transparent text-lg text-[#5b6478] outline-none placeholder:text-[#9aa3b5]"
          />
        </div>

        {form.fields.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#d9dfeb] bg-white px-6 py-14 text-center">
            <p className="text-base font-semibold text-[#0b1437]">No questions yet</p>
            <p className="mt-1 text-sm text-[#5b6478]">Pick a type from the list above to add your first question.</p>
          </div>
        ) : (
          <ol className="mt-4 space-y-3">
            {form.fields.map((f, i) => {
              const Icon = ICONS[f.type];
              const on = f.id === selectedId;
              return (
                <li key={f.id}>
                  <div
                    id={`field-${f.id}`}
                    tabIndex={0}
                    onClick={() => focusField(f.id)}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        focusField(f.id);
                      }
                    }}
                    aria-label={`${TYPE_LABEL[f.type]}: ${f.label || "Untitled"}. Select to edit.`}
                    className={`cursor-pointer rounded-2xl border bg-white p-5 shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-[#2a55d4] ${
                      on ? "border-[#2a55d4] ring-2 ring-[#2a55d4]/30" : "border-[#e3e8f0] hover:border-[#c5cde0]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="flex items-center gap-2 text-sm text-[#5b6478]">
                        <Icon className="size-4" aria-hidden /> {TYPE_LABEL[f.type]}
                        {f.required && <span className="text-red-600">· Required</span>}
                      </p>
                      <div className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => move(f.id, -1)} disabled={i === 0} aria-label="Move up" className={iconBtn}>
                          <ArrowUp className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(f.id, 1)}
                          disabled={i === form.fields.length - 1}
                          aria-label="Move down"
                          className={iconBtn}
                        >
                          <ArrowDown className="size-4" />
                        </button>
                        <button type="button" onClick={() => duplicate(f)} aria-label="Duplicate" className={iconBtn}>
                          <Copy className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(f)}
                          aria-label="Delete"
                          className={`${iconBtn} text-red-600 hover:text-red-700`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                    <p className={`mt-2 text-lg font-medium ${f.type === "heading" ? "text-xl" : ""} text-[#0b1437]`}>
                      {f.label || <span className="text-[#9aa3b5]">Untitled question</span>}
                    </p>
                    <FieldPreview f={f} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-6">
          <span
            style={{ backgroundColor: THEMES[caps.branding ? form.theme : "navy"].accent, color: THEMES[caps.branding ? form.theme : "navy"].onAccent }}
            className="inline-flex h-12 items-center rounded-xl px-6 text-base font-medium shadow-md"
          >
            {form.submitText || "Submit"}
          </span>
        </div>

        <div aria-live="polite" className="mt-4 min-h-6">
          {undo && (
            <p className="text-sm text-[#5b6478]">
              Question deleted.{" "}
              <button type="button" onClick={restore} className="font-medium text-[#14246b] underline">
                Undo
              </button>
            </p>
          )}
        </div>
      </section>

      {/* Settings panel */}
      <aside
        ref={panelRef}
        aria-label="Settings"
        className="rounded-2xl border border-[#e3e8f0] bg-white p-5 shadow-sm xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:self-start xl:overflow-y-auto"
      >
        <div role="tablist" aria-label="Settings sections" className="mb-6 flex rounded-xl bg-[#edf1f8] p-1">
          {PANEL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={panelTab === t.id}
              onClick={() => setPanelTab(t.id)}
              className={`flex-1 rounded-lg px-2 py-2 text-sm font-medium transition ${
                panelTab === t.id ? "bg-white text-[#0b1437] shadow-sm" : "text-[#5b6478] hover:text-[#0b1437]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {panelTab === "field" &&
          (selected ? (
            <FieldPanel
              key={selected.id}
              field={selected}
              onChange={(patch) => updateField(selected.id, patch)}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <p className="py-8 text-center text-sm text-[#5b6478]">
              Click a question to edit it, or add a new one from the list.
            </p>
          ))}
        {panelTab === "form" && <FormPanel form={form} update={update} caps={caps} />}
        {panelTab === "after" && (
          <div>
            <h2 className="mb-4 text-lg font-semibold tracking-tight text-[#0b1437]">After someone submits</h2>
            <AfterSubmitFields form={form} update={update} caps={caps} emailProviderConnected={emailProviderConnected} />
          </div>
        )}
      </aside>
    </div>
  );
}