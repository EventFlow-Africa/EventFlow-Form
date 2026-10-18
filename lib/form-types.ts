import type { TField } from "./templates";
import type { FormStatus } from "./workspace-data";

/* ---------- model ---------- */

export type FieldType =
  | "text" | "textarea" | "email" | "tel" | "number" | "url"
  | "single" | "multiple" | "dropdown" | "yesno"
  | "date" | "heading";

export type Answers = Record<string, string | string[]>;

export type FormField = {
  id: string;
  type: FieldType;
  label: string;
  description: string;
  placeholder: string;
  required: boolean;
  options: string[];
};

export type AfterSubmit = {
  mode: "message" | "redirect" | "conditional";
  heading: string;
  message: string;
  nextStep: string;
  redirectUrl: string;
  /** The question whose answer decides where people go (single choice, dropdown or yes/no) */
  conditionalFieldId: string;
  rules: { option: string; url: string }[];
  fallbackUrl: string;
};

export type ConfirmationEmail = { enabled: boolean; subject: string; message: string };

export type ThemeId = "navy" | "sand" | "green" | "berry" | "black";
export type FontId = "clean" | "classic" | "bold";

export type FormDoc = {
  id: string;
  title: string;
  description: string;
  purpose: string;
  status: FormStatus;
  slug: string;
  /** Full public link, built by the server (it may use a custom domain) */
  publicUrl: string;
  createdAt: string;
  updatedAt: string;
  submitText: string;
  showLogo: boolean;
  logoUrl: string;
  headerImageUrl: string;
  backgroundImageUrl: string;
  theme: ThemeId;
  font: FontId;
  fields: FormField[];
  afterSubmit: AfterSubmit;
  confirmationEmail: ConfirmationEmail;
  closedMessage: string;
};

export type FormResponse = {
  id: string;
  /** ISO date string */
  submittedAt: string;
  answers: Answers;
};

/* ---------- field types ---------- */

export const TYPE_LABEL: Record<FieldType, string> = {
  text: "Short text",
  textarea: "Long text",
  email: "Email",
  tel: "Phone number",
  number: "Number",
  url: "Website URL",
  single: "Single choice",
  multiple: "Multiple choice",
  dropdown: "Dropdown",
  yesno: "Yes / No",
  date: "Date",
  heading: "Section heading",
};

const DEFAULT_LABEL: Record<FieldType, string> = {
  text: "Short answer",
  textarea: "Long answer",
  email: "Email address",
  tel: "Phone number",
  number: "Number",
  url: "Website",
  single: "Pick one",
  multiple: "Pick any that apply",
  dropdown: "Choose an option",
  yesno: "Yes or no?",
  date: "Date",
  heading: "Section heading",
};

export const FIELD_GROUPS: { title: string; types: FieldType[] }[] = [
  { title: "Basic", types: ["text", "textarea", "email", "tel", "number", "url"] },
  { title: "Choice", types: ["single", "multiple", "dropdown", "yesno"] },
  { title: "Other", types: ["date", "heading"] },
];

/** A question can be switched to another type in the same group. */
const SAME_KIND: FieldType[][] = [
  ["text", "textarea", "email", "tel", "number", "url"],
  ["single", "multiple", "dropdown", "yesno"],
  ["date"],
  ["heading"],
];
export const kindGroup = (t: FieldType) => SAME_KIND.find((g) => g.includes(t)) ?? [t];
export const hasOptions = (t: FieldType) => t === "single" || t === "multiple" || t === "dropdown";
export const takesPlaceholder = (t: FieldType) => kindGroup(t)[0] === "text";
export const optionsFor = (f: FormField) =>
  f.type === "yesno" ? ["Yes", "No"] : f.options.map((o) => o.trim()).filter(Boolean);

export function newField(type: FieldType): FormField {
  return {
    id: crypto.randomUUID(),
    type,
    label: DEFAULT_LABEL[type],
    description: "",
    placeholder: type === "email" ? "you@example.com" : "",
    required: false,
    options: hasOptions(type) ? ["Option 1", "Option 2"] : [],
  };
}

/* ---------- design ---------- */

export const THEMES: Record<ThemeId, { label: string; accent: string; onAccent: string }> = {
  navy: { label: "Navy", accent: "#14246b", onAccent: "#ffffff" },
  sand: { label: "Sand", accent: "#dfb783", onAccent: "#1b1b1f" },
  green: { label: "Forest", accent: "#0f4a38", onAccent: "#ffffff" },
  berry: { label: "Berry", accent: "#9a3566", onAccent: "#ffffff" },
  black: { label: "Charcoal", accent: "#1c1c1c", onAccent: "#ffffff" },
};

export const FONTS: Record<FontId, { label: string; body: string; heading: string }> = {
  clean: {
    label: "Clean and friendly",
    body: "var(--font-inter), system-ui, sans-serif",
    heading: "var(--font-inter), system-ui, sans-serif",
  },
  classic: {
    label: "Classic and elegant",
    body: "Georgia, 'Times New Roman', serif",
    heading: "Georgia, 'Times New Roman', serif",
  },
  bold: {
    label: "Bold and expressive",
    body: "var(--font-inter), system-ui, sans-serif",
    heading: "var(--font-dela-gothic-one), var(--font-inter), sans-serif",
  },
};

export const PURPOSES = [
  "General",
  "Event registration",
  "Lead generation",
  "Application",
  "Survey / feedback",
  "Contact / enquiry",
  "Waitlist",
];

/* ---------- defaults and conversions (also useful on the server) ---------- */

export const DEFAULT_AFTER_SUBMIT: AfterSubmit = {
  mode: "message",
  heading: "Thank you!",
  message: "Your response has been received.",
  nextStep: "",
  redirectUrl: "",
  conditionalFieldId: "",
  rules: [],
  fallbackUrl: "",
};

export const DEFAULT_CONFIRMATION_EMAIL: ConfirmationEmail = {
  enabled: false,
  subject: "Thanks for your response",
  message: "We received your response. Thank you for joining us.",
};

export function blankForm(over: Partial<FormDoc> & Pick<FormDoc, "id">): FormDoc {
  const now = new Date().toISOString();
  return {
    title: "Untitled form",
    description: "",
    purpose: "General",
    status: "draft",
    slug: `untitled-form-${over.id.slice(0, 6)}`,
    publicUrl: "",
    createdAt: now,
    updatedAt: now,
    submitText: "Submit",
    showLogo: true,
    logoUrl: "",
    headerImageUrl: "",
    backgroundImageUrl: "",
    theme: "navy",
    font: "clean",
    fields: [],
    afterSubmit: { ...DEFAULT_AFTER_SUBMIT },
    confirmationEmail: { ...DEFAULT_CONFIRMATION_EMAIL },
    closedMessage: "This form is no longer accepting responses.",
    ...over,
  };
}

/** Use this when creating a form from a template or an AI draft (createFormFromTemplate / createFormFromDraft). */
const KIND_TO_TYPE: Record<TField["kind"], FieldType> = {
  text: "text",
  email: "email",
  tel: "tel",
  textarea: "textarea",
  select: "dropdown",
  scale: "single",
  chips: "multiple",
  yesno: "yesno",
};

export function fieldsFromTemplate(fields: TField[]): FormField[] {
  return fields.map((f) => ({
    id: crypto.randomUUID(),
    type: KIND_TO_TYPE[f.kind],
    label: f.label,
    description: "",
    placeholder: f.placeholder ?? "",
    required: !!f.required,
    options: f.options ?? [],
  }));
}

/* ---------- checks ---------- */

export function isWebUrl(value: string) {
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Plain-language list of what's stopping a form from being published. Empty means it's ready. */
export function validateForPublish(form: FormDoc): string[] {
  const problems: string[] = [];
  if (!form.title.trim()) problems.push("Give your form a name.");
  if (form.fields.filter((f) => f.type !== "heading").length === 0) problems.push("Add at least one question.");

  form.fields.forEach((f, i) => {
    const name = f.label.trim() || `Item ${i + 1}`;
    if (!f.label.trim()) problems.push(`Item ${i + 1} needs a label.`);
    if (hasOptions(f.type)) {
      const opts = optionsFor(f);
      if (opts.length < 2) problems.push(`“${name}” needs at least two options.`);
      else if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length)
        problems.push(`“${name}” has the same option twice.`);
    }
  });

  const a = form.afterSubmit;
  if (a.mode === "redirect" && !isWebUrl(a.redirectUrl)) {
    problems.push("Add a valid redirect link in After submit. It must start with https://");
  }
  if (a.mode === "conditional") {
    const field = form.fields.find((f) => f.id === a.conditionalFieldId);
    if (!field) {
      problems.push("Choose which question decides where people go in After submit.");
    } else {
      const covered = optionsFor(field).every((o) => a.rules.some((r) => r.option === o && isWebUrl(r.url)));
      if (!covered && !isWebUrl(a.fallbackUrl)) {
        problems.push("In After submit, add a link for every answer, or a link for everyone else.");
      }
    }
  }
  return problems;
}

/** Checks one submission. Reuse this on the server when you accept real responses. */
export function validateAnswers(fields: FormField[], answers: Answers) {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (f.type === "heading") continue;
    const v = answers[f.id];
    const empty = Array.isArray(v) ? v.length === 0 : !v || !v.trim();
    if (empty) {
      if (f.required) errors[f.id] = "This question is required.";
      continue;
    }
    if (Array.isArray(v)) {
      if (f.type !== "multiple" || v.some((x) => !optionsFor(f).includes(x))) errors[f.id] = "Choose from the options.";
      continue;
    }
    const s = v.trim();
    if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(s)) errors[f.id] = "Enter a valid email address.";
    else if (f.type === "url" && !isWebUrl(s)) errors[f.id] = "Enter a link starting with http:// or https://";
    else if (f.type === "number" && !Number.isFinite(Number(s))) errors[f.id] = "Enter a number.";
    else if (f.type === "tel" && !/^\+?[\d\s().-]{6,}$/.test(s)) errors[f.id] = "Enter a valid phone number.";
    else if ((f.type === "single" || f.type === "dropdown" || f.type === "yesno") && !optionsFor(f).includes(s))
      errors[f.id] = "Choose one of the options.";
  }
  return errors;
}

/** Where to send someone after they submit, or "" to show the thank-you message. */
export function redirectTarget(form: FormDoc, answers: Answers): string {
  const a = form.afterSubmit;
  if (a.mode === "redirect") return isWebUrl(a.redirectUrl) ? a.redirectUrl : "";
  if (a.mode === "conditional") {
    const v = answers[a.conditionalFieldId];
    const picked = Array.isArray(v) ? v : v ? [v] : [];
    const rule = a.rules.find((r) => picked.includes(r.option) && isWebUrl(r.url));
    if (rule) return rule.url;
    return isWebUrl(a.fallbackUrl) ? a.fallbackUrl : "";
  }
  return "";
}