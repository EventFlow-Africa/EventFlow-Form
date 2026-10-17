/**
 * Temporary storage for forms, kept in this browser's localStorage so the
 * editor works end to end before the backend exists.
 * When the backend is ready, keep these function names and swap the insides
 * for API or database calls. Nothing else in the app needs to change.
 */
import { CATEGORIES, CHOICE_TYPES, type Category, type FieldType, type GeneratedForm } from "@/lib/ai-form";
import { MOCK_FORMS, type FormStatus, type FormSummary } from "@/lib/forms";
import { deleteAllResponses, listResponses } from "@/lib/response-store";
import { TEMPLATES } from "@/lib/templates";

export type EditorField = {
  id: string;
  type: FieldType;
  label: string;
  helperText: string;
  placeholder: string;
  required: boolean;
  options: string[];
  /** Only show this question when an earlier question has this answer. */
  showIf?: { fieldId: string; equals: string } | null;
  /** Text questions: min and max number of characters. Number questions: min and max value. */
  min?: number | null;
  max?: number | null;
};

export type AfterSubmit = {
  mode: "message" | "redirect";
  heading: string;
  message: string;
  nextStep: string;
  redirectUrl: string;
  closedMessage: string;
};

export type FormDraft = {
  id: string;
  name: string;
  description: string;
  category: Category;
  status: FormStatus;
  slug: string;
  /** Close the form once this many responses are in. Empty means no limit. */
  responseLimit?: number | null;
  /** Local date and time (YYYY-MM-DDTHH:mm) when the form stops accepting responses. */
  closesAt?: string | null;
  /** Accent colour and logo link shown on the public form. */
  brand?: { color: string; logoUrl: string };
  fields: EditorField[];
  afterSubmit: AfterSubmit;
  createdAt: string;
  updatedAt: string;
};

const PREFIX = "ef-forms:v1:";

export const uid = () => Math.random().toString(36).slice(2, 10);
export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "form";

const DEFAULT_AFTER: AfterSubmit = {
  mode: "message",
  heading: "Thank you!",
  message: "Your response has been received.",
  nextStep: "",
  redirectUrl: "",
  closedMessage: "This form is no longer accepting responses.",
};

/* ---------- building drafts ---------- */

export function newField(type: FieldType): EditorField {
  return {
    id: uid(),
    type,
    label: "Untitled question",
    helperText: "",
    placeholder: "",
    required: false,
    options: CHOICE_TYPES.includes(type) ? ["Option 1", "Option 2"] : [],
  };
}

/** Templates only store question labels, so pick a sensible field type from the wording. */
function guessSpec(label: string): Omit<EditorField, "id"> {
  const l = label.toLowerCase();
  let type: FieldType = "short_text";
  let options: string[] = [];
  let placeholder = "";

  if (l.includes("email")) { type = "email"; placeholder = "you@example.com"; }
  else if (l.includes("phone")) type = "phone";
  else if (l.includes("ticket type")) { type = "single_choice"; options = ["General admission", "VIP"]; }
  else if (l.includes("how will you attend")) { type = "single_choice"; options = ["Physically", "Virtually"]; }
  else if (l.includes("rating")) { type = "single_choice"; options = ["Excellent", "Good", "Fair", "Poor"]; }
  else if (l.startsWith("would you")) type = "yes_no";
  else if (/message|why |experience|went well|be better|help|interests/.test(l)) type = "long_text";

  return {
    type,
    label,
    helperText: "",
    placeholder,
    required: (l.includes("name") || l.includes("email")) && !l.includes("optional"),
    options,
  };
}

const guessField = (label: string): EditorField => ({ id: uid(), ...guessSpec(label) });

/** What a template's questions will look like. Safe to call while rendering (no ids, no clock). */
export function templatePreview(templateId: string): Omit<EditorField, "id">[] {
  const t = TEMPLATES.find((x) => x.id === templateId);
  return (t ? t.fields : ["Full name", "Email address"]).map(guessSpec);
}

const TEMPLATE_CATEGORY: Record<string, Category> = {
  "event-registration": "Event registration",
  "lead-capture": "Lead generation",
  "contact-enquiry": "General",
  application: "Application",
  "survey-feedback": "Feedback",
  waitlist: "Waitlist",
};

function baseDraft(p: Pick<FormDraft, "name" | "category" | "fields"> & Partial<FormDraft>): FormDraft {
  const now = new Date().toISOString();
  const id = p.id ?? uid();
  return {
    id,
    description: "",
    status: "draft",
    slug: `${slugify(p.name)}-${id.slice(0, 4)}`,
    afterSubmit: { ...DEFAULT_AFTER },
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}

export function draftFromTemplate(templateId: string): FormDraft {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t) {
    return baseDraft({ name: "Untitled form", category: "General", fields: ["Full name", "Email address"].map(guessField) });
  }
  return baseDraft({
    name: t.name,
    description: t.description,
    category: TEMPLATE_CATEGORY[t.id] ?? "General",
    fields: t.fields.map(guessField),
  });
}

export function draftFromGenerated(g: GeneratedForm): FormDraft {
  return baseDraft({
    name: g.name,
    description: g.description,
    category: g.category,
    fields: g.fields.map((f) => ({
      id: uid(),
      type: f.type,
      label: f.label,
      helperText: f.helperText,
      placeholder: "",
      required: f.required,
      options: f.options,
    })),
    afterSubmit: {
      ...DEFAULT_AFTER,
      mode: g.afterSubmit.mode,
      heading: g.afterSubmit.heading,
      message: g.afterSubmit.message,
      redirectUrl: g.afterSubmit.redirectUrl,
    },
  });
}

/* ---------- storage ---------- */

export function saveForm(form: FormDraft): FormDraft {
  const next = { ...form, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(PREFIX + next.id, JSON.stringify(next));
  } catch {}
  return next;
}

export function loadForm(id: string): FormDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREFIX + id);
    if (raw) return JSON.parse(raw) as FormDraft;
  } catch {}

  // Sample forms from the list open with a small starter form.
  const m = MOCK_FORMS.find((f) => f.id === id);
  if (!m) return null;
  return baseDraft({
    id: m.id,
    name: m.name,
    category: (CATEGORIES as readonly string[]).includes(m.category) ? (m.category as Category) : "General",
    status: m.status,
    createdAt: m.updatedAt,
    updatedAt: m.updatedAt,
    fields: ["Full name", "Email address"].map(guessField),
  });
}

export function deleteForm(id: string) {
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {}
  deleteAllResponses(id);
}

function listStored(): FormDraft[] {
  const out: FormDraft[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(PREFIX)) out.push(JSON.parse(localStorage.getItem(key) as string));
    }
  } catch {}
  return out;
}

function withCounts(base: Omit<FormSummary, "responses" | "responsesLast7">): FormSummary {
  const mock = MOCK_FORMS.find((m) => m.id === base.id);
  const rs = listResponses(base.id);
  if (rs.length === 0) {
    return { ...base, responses: mock?.responses ?? 0, responsesLast7: mock?.responsesLast7 ?? 0 };
  }
  const week = Date.now() - 7 * 86_400_000;
  return {
    ...base,
    responses: rs.length,
    responsesLast7: rs.filter((r) => Date.parse(r.submittedAt) >= week).length,
  };
}

/** Forms saved in this browser first, then the sample forms. */
export function listAllSummaries(): FormSummary[] {
  const stored = listStored();
  const storedIds = new Set(stored.map((f) => f.id));
  return [
    ...stored.map((f) =>
      withCounts({ id: f.id, name: f.name, category: f.category, status: f.status, updatedAt: f.updatedAt }),
    ),
    ...MOCK_FORMS.filter((m) => !storedIds.has(m.id)).map((m) =>
      withCounts({ id: m.id, name: m.name, category: m.category, status: m.status, updatedAt: m.updatedAt }),
    ),
  ];
}

/** Finds a form by its public link, including the sample forms. */
export function loadFormBySlug(slug: string): FormDraft | null {
  const stored = listStored();
  const hit = stored.find((f) => f.slug === slug);
  if (hit) return hit;
  const storedIds = new Set(stored.map((f) => f.id));
  for (const m of MOCK_FORMS) {
    if (storedIds.has(m.id)) continue;
    const d = loadForm(m.id);
    if (d?.slug === slug) return d;
  }
  return null;
}

export function isSlugTaken(slug: string, exceptId: string): boolean {
  const other = loadFormBySlug(slug);
  return !!other && other.id !== exceptId;
}

export function duplicateForm(id: string): FormDraft | null {
  const src = loadForm(id);
  if (!src) return null;
  const copyId = uid();
  const now = new Date().toISOString();
  return saveForm({
    ...src,
    id: copyId,
    name: `${src.name} (copy)`,
    status: "draft",
    slug: `${slugify(src.name)}-${copyId.slice(0, 4)}`,
    fields: src.fields.map((f) => ({ ...f, id: uid(), options: [...f.options] })),
    afterSubmit: { ...src.afterSubmit },
    createdAt: now,
    updatedAt: now,
  });
}

/* ---------- creating ---------- */

/** Pass "blank" for an empty form, or a template id from lib/templates.ts. */
export async function createForm(templateId: string | "blank"): Promise<{ id: string }> {
  const draft = saveForm(draftFromTemplate(templateId));
  return { id: draft.id };
}

export async function createFormFromGenerated(form: GeneratedForm): Promise<{ id: string }> {
  const draft = saveForm(draftFromGenerated(form));
  return { id: draft.id };
}