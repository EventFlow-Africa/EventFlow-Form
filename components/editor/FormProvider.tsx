"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import type { FieldType } from "@/lib/ai-form";
import { fieldProblems } from "@/lib/conditions";
import { loadForm, newField, saveForm, uid, type EditorField, type FormDraft } from "@/lib/form-store";

type Panel = "field" | "form" | "after";
type SaveState = "idle" | "saving" | "saved";

type Ctx = {
  form: FormDraft;
  update: (patch: Partial<FormDraft>) => void;
  updateField: (id: string, patch: Partial<EditorField>) => void;
  addField: (type: FieldType) => void;
  moveField: (id: string, dir: -1 | 1) => void;
  duplicateField: (id: string) => void;
  removeField: (id: string) => void;
  selectedId: string | null;
  select: (id: string | null) => void;
  panel: Panel;
  setPanel: (p: Panel) => void;
  saveState: SaveState;
  /** Returns an error message if the form can't be published, otherwise null. */
  togglePublish: () => string | null;
};

const EditorContext = createContext<Ctx | null>(null);

export function useFormEditor() {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error("useFormEditor must be used inside FormProvider");
  return ctx;
}

export function FormProvider({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  // undefined = still loading, null = not found
  const [form, setForm] = useState<FormDraft | null | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>("field");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const dirty = useRef(false);

  useEffect(() => {
    const f = loadForm(id);
    dirty.current = false;
    setForm(f);
    setSelectedId(f?.fields[0]?.id ?? null);
  }, [id]);

  // Autosave shortly after the last change.
  useEffect(() => {
    if (!form || !dirty.current) return;
    setSaveState("saving");
    const t = setTimeout(() => {
      saveForm(form);
      dirty.current = false;
      setSaveState("saved");
    }, 400);
    return () => clearTimeout(t);
  }, [form]);

  const mutate = useCallback((fn: (f: FormDraft) => FormDraft) => {
    dirty.current = true;
    setForm((f) => (f ? fn(f) : f));
  }, []);

  if (form === undefined) return <EditorSkeleton />;
  if (form === null) return <NotFound />;

  const update = (patch: Partial<FormDraft>) => mutate((f) => ({ ...f, ...patch }));

  const updateField = (fid: string, patch: Partial<EditorField>) =>
    mutate((f) => ({ ...f, fields: f.fields.map((x) => (x.id === fid ? { ...x, ...patch } : x)) }));

  const addField = (type: FieldType) => {
    const field = newField(type);
    mutate((f) => ({ ...f, fields: [...f.fields, field] }));
    setSelectedId(field.id);
    setPanel("field");
  };

  const moveField = (fid: string, dir: -1 | 1) =>
    mutate((f) => {
      const i = f.fields.findIndex((x) => x.id === fid);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= f.fields.length) return f;
      const fields = [...f.fields];
      [fields[i], fields[j]] = [fields[j], fields[i]];
      return { ...f, fields };
    });

  const duplicateField = (fid: string) => {
    const src = form.fields.find((x) => x.id === fid);
    if (!src) return;
    const copy: EditorField = { ...src, id: uid(), options: [...src.options] };
    mutate((f) => {
      const i = f.fields.findIndex((x) => x.id === fid);
      const fields = [...f.fields];
      fields.splice(i + 1, 0, copy);
      return { ...f, fields };
    });
    setSelectedId(copy.id);
  };

  const removeField = (fid: string) => {
    const i = form.fields.findIndex((x) => x.id === fid);
    const rest = form.fields.filter((x) => x.id !== fid);
    mutate((f) => ({ ...f, fields: f.fields.filter((x) => x.id !== fid) }));
    if (selectedId === fid) setSelectedId(rest[Math.min(i, rest.length - 1)]?.id ?? null);
  };

  const togglePublish = () => {
    if (form.status === "published") {
      update({ status: "draft" });
      return null;
    }
    if (form.fields.length === 0) return "Add at least one field before publishing.";
    if (form.fields.some((f) => !f.label.trim())) return "Every field needs a question. Check for empty ones.";
    const problem = fieldProblems(form.fields);
    if (problem) return problem;
    if (form.afterSubmit.mode === "redirect" && !/^https?:\/\//i.test(form.afterSubmit.redirectUrl))
      return "Add a full redirect link starting with https://, or switch to a thank-you message.";
    update({ status: "published" });
    return null;
  };

  return (
    <EditorContext.Provider
      value={{
        form,
        update,
        updateField,
        addField,
        moveField,
        duplicateField,
        removeField,
        selectedId,
        select: (fid) => {
          setSelectedId(fid);
          if (fid) setPanel("field");
        },
        panel,
        setPanel,
        saveState,
        togglePublish,
      }}
    >
      {children}
    </EditorContext.Provider>
  );
}

export function EditorSkeleton() {
  return (
    <div className="animate-pulse p-6" aria-busy="true" aria-label="Loading form">
      <div className="h-8 w-64 rounded-lg bg-black/10" />
      <div className="mt-6 h-10 w-full max-w-md rounded-lg bg-black/5" />
      <div className="mt-8 grid gap-4 lg:grid-cols-[13rem_1fr_20rem]">
        <div className="h-72 rounded-2xl bg-black/5" />
        <div className="h-72 rounded-2xl bg-black/5" />
        <div className="h-72 rounded-2xl bg-black/5" />
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div>
        <h1 className="font-dela text-2xl">We can&apos;t find that form</h1>
        <p className="mx-auto mt-2 max-w-sm text-ink/70">
          It may have been deleted, or it was created in a different browser.
        </p>
        <Link href="/forms" className="mt-6 inline-flex rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo">
          Back to all forms
        </Link>
      </div>
    </div>
  );
}