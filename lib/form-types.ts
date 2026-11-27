import type { TField } from "./templates";
import type { FormStatus } from "./workspace-data";

/* ---------- model ---------- */

export type FieldType =
  | "text" | "textarea" | "email" | "tel" | "number" | "url"
  | "name" | "address"
  | "single" | "multiple" | "dropdown" | "yesno"
  | "date" | "file" | "heading";

export type NamePart = "first" | "middle" | "last";
export type AddressPart = "street" | "city" | "state" | "lga" | "postal" | "country";

export const NAME_PARTS: { id: NamePart; label: string }[] = [
  { id: "first", label: "First name" },
  { id: "middle", label: "Middle name" },
  { id: "last", label: "Last name" },
];

export const ADDRESS_PARTS: { id: AddressPart; label: string }[] = [
  { id: "street", label: "Street address" },
  { id: "city", label: "City / Town" },
  { id: "state", label: "State / Region" },
  { id: "lga", label: "LGA (Nigeria)" },
  { id: "postal", label: "Postal / ZIP code" },
  { id: "country", label: "Country" },
];

/** Used when a Name or Address question is first added. */
export const DEFAULT_PARTS: Partial<Record<FieldType, string[]>> = {
  name: ["first", "last"],
  address: ["street", "state", "lga", "postal", "country"],
};

export const isComposite = (t: FieldType) => t === "name" || t === "address";
/** Answers to the parts of a Name or Address question are stored under "<questionId>:<part>". */
export const partKey = (fieldId: string, part: string) => `${fieldId}:${part}`;
export const allowedParts = (t: FieldType): string[] =>
  t === "name" ? NAME_PARTS.map((p) => p.id) : t === "address" ? ADDRESS_PARTS.map((p) => p.id) : [];

export type Answers = Record<string, string | string[]>;

/** What is stored as the answer when someone picks the "Other" choice. Their typed text goes under "<questionId>:other". */
export const OTHER_VALUE = "__other__";
export const otherKey = (fieldId: string) => `${fieldId}:other`;

/** "Show this question only when the answer to an earlier question is one of these." */
export type ShowIf = { fieldId: string; values: string[] };

export type FormField = {
  id: string;
  type: FieldType;
  label: string;
  description: string;
  placeholder: string;
  required: boolean;
  options: string[];
  /** For Name and Address: which parts to collect, in order. Empty for other types. */
  parts: string[];
  /** Choice questions: add an "Other" choice that shows a text box when picked */
  allowOther?: boolean;
  /** The name of that choice, e.g. "Other" or "Custom". Empty means "Other". */
  otherLabel?: string;
  /** Conditional logic: when set, the question only appears if the earlier question was answered this way. */
  showIf?: ShowIf;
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

/** Email the form owner (or their team) when someone submits. Off by default. */
export type Notifications = { enabled: boolean; emails: string[] };
export const DEFAULT_NOTIFICATIONS: Notifications = { enabled: false, emails: [] };

export type ConfirmationEmail = {
  enabled: boolean;
  /** The name people see as the sender. Empty means the form owner's own name. */
  fromName: string;
  subject: string;
  message: string;
};

export type ThemeId = "navy" | "sand" | "green" | "berry" | "black";
export type FontId = "clean" | "classic" | "bold";

export type MediaKind = "logo" | "header" | "background" | "share";
/** Images are only ever our own uploads, served from here. */
export const MEDIA_URL_RE = /^\/api\/media\/[A-Za-z0-9]{10,40}\/(logo|header|background|share)\?v=\d{1,16}$/;
export const isMediaUrl = (v: string) => MEDIA_URL_RE.test(v);

/** When a form takes responses, and how many times one person may respond. */
export type Availability = {
  /** ISO date-time the form opens. Empty means it is already open. */
  opensAt: string;
  /** ISO date-time the form closes. Empty means it never closes. */
  closesAt: string;
  /** true: each email address can respond once. false: anyone, any number of times. */
  onePerPerson: boolean;
};

export const DEFAULT_AVAILABILITY: Availability = { opensAt: "", closesAt: "", onePerPerson: false };

/** Is the form inside its open period right now? (A published form is also only open inside this window.) */
export function availabilityState(a: Availability, now = Date.now()): "open" | "not_yet" | "closed" {
  const opens = a.opensAt ? Date.parse(a.opensAt) : NaN;
  const closes = a.closesAt ? Date.parse(a.closesAt) : NaN;
  if (!Number.isNaN(opens) && now < opens) return "not_yet";
  if (!Number.isNaN(closes) && now >= closes) return "closed";
  return "open";
}

/** How the questions are shown: all on one page, one at a time, or in pages that follow the section headings. */
export const PRESENTATIONS = {
  classic: { label: "Classic · all questions", hint: "Everything on one page" },
  card: { label: "Card · one question at a time", hint: "People answer one question, then tap Next" },
  steps: { label: "Multi-step · section pages", hint: "Each Section heading starts a new page" },
} as const;
export type PresentationId = keyof typeof PRESENTATIONS;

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
  designId: string;
  kicker: string;
  tagline: string;
  showIcons: boolean;
  presentation: PresentationId;
  /** What shows when the link is shared on WhatsApp, Facebook and so on. Empty means "use the form's own". */
  shareTitle: string;
  shareDescription: string;
  shareImageUrl: string;
  logoUrl: string;
  headerImageUrl: string;
  backgroundImageUrl: string;
  theme: ThemeId;
  font: FontId;
  style: FormStyle;
  fields: FormField[];
  afterSubmit: AfterSubmit;
  confirmationEmail: ConfirmationEmail;
  closedMessage: string;
  availability: Availability;
  notifications: Notifications;
};

export type FormResponse = {
  id: string;
  /** ISO date string */
  submittedAt: string;
  answers: Answers;
};

/* ---------- file uploads ---------- */

/** The biggest file one person can upload to one question. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Allowed file types. "image" files go to Cloudinary as pictures (PDFs included); the rest as plain files. */
export const FILE_TYPES: Record<string, "image" | "raw"> = {
  jpg: "image", jpeg: "image", png: "image", webp: "image", gif: "image", pdf: "image",
  doc: "raw", docx: "raw", xls: "raw", xlsx: "raw", ppt: "raw", pptx: "raw", txt: "raw", csv: "raw",
};
export const FILE_ACCEPT = Object.keys(FILE_TYPES).map((e) => `.${e}`).join(",");
export const FILE_HELP = "PDF, picture, Word, Excel, PowerPoint, text or CSV · up to 5 MB";
export const fileExt = (name: string) => (name.split(".").pop() ?? "").toLowerCase();
/** An answer to a file question is the web address of the stored file. */
export const isFileUrl = (v: string) => /^https:\/\/res\.cloudinary\.com\/[^\s]{5,500}$/.test(v);

/* ---------- field types ---------- */

export const TYPE_LABEL: Record<FieldType, string> = {
  text: "Short text",
  textarea: "Long text",
  email: "Email",
  tel: "Phone number",
  number: "Number",
  url: "Website URL",
  name: "Name",
  address: "Address",
  single: "Single choice",
  multiple: "Multiple choice",
  dropdown: "Dropdown",
  yesno: "Yes / No",
  date: "Date",
  file: "File upload",
  heading: "Section heading",
};

const DEFAULT_LABEL: Record<FieldType, string> = {
  text: "Short answer",
  textarea: "Long answer",
  email: "Email address",
  tel: "Phone number",
  number: "Number",
  url: "Website",
  name: "Name",
  address: "Address",
  single: "Pick one",
  multiple: "Pick any that apply",
  dropdown: "Choose an option",
  yesno: "Yes or no?",
  date: "Date",
  file: "Upload a file",
  heading: "Section heading",
};

export const FIELD_GROUPS: { title: string; types: FieldType[] }[] = [
  { title: "Basic", types: ["text", "textarea", "email", "tel", "number", "url"] },
  { title: "Contact", types: ["name", "address"] },
  { title: "Choice", types: ["single", "multiple", "dropdown", "yesno"] },
  { title: "Other", types: ["date", "file", "heading"] },
];

/** A question can be switched to another type in the same group. */
const SAME_KIND: FieldType[][] = [
  ["text", "textarea", "email", "tel", "number", "url", "name", "address", "file"],
  ["single", "multiple", "dropdown", "yesno"],
  ["date"],
  ["heading"],
];
export const kindGroup = (t: FieldType) => SAME_KIND.find((g) => g.includes(t)) ?? [t];
export const hasOptions = (t: FieldType) => t === "single" || t === "multiple" || t === "dropdown";
export const takesPlaceholder = (t: FieldType) => ["text", "textarea", "email", "tel", "number", "url"].includes(t);
/** Choice questions that can have an "Other" choice with a text box. */
export const acceptsOther = (f: FormField) => f.allowOther === true && hasOptions(f.type);
export const otherLabelOf = (f: FormField) => f.otherLabel?.trim() || "Other";
export const optionsFor = (f: FormField) =>
  f.type === "yesno" ? ["Yes", "No"] : f.options.map((o) => o.trim()).filter(Boolean);

/** Questions whose answer can decide which other questions appear. */
export const canControl = (f: FormField) => f.type === "single" || f.type === "dropdown" || f.type === "yesno";

/** Should this question be shown, given what has been answered so far? Questions without a condition are always shown. */
export function isVisible(f: FormField, answers: Answers, all: FormField[], depth = 0): boolean {
  const c = f.showIf;
  if (!c) return true;
  const controller = all.find((x) => x.id === c.fieldId);
  // If the deciding question is gone, show the question rather than leaving it hidden forever.
  if (!controller || depth > 20) return true;
  if (!isVisible(controller, answers, all, depth + 1)) return false;
  const v = answers[controller.id];
  const picked = Array.isArray(v) ? v : v ? [v] : [];
  return picked.some((p) => c.values.includes(p));
}

export const visibleFields = (fields: FormField[], answers: Answers) => fields.filter((f) => isVisible(f, answers, fields));

/** Removes the answers to questions that are hidden, so they are never saved. */
export function pruneHidden(fields: FormField[], answers: Answers): Answers {
  const out: Answers = { ...answers };
  for (const f of fields) {
    if (isVisible(f, answers, fields)) continue;
    delete out[f.id];
    delete out[otherKey(f.id)];
    for (const p of f.parts) delete out[partKey(f.id, p)];
  }
  return out;
}

export function newField(type: FieldType): FormField {
  return {
    id: crypto.randomUUID(),
    type,
    label: DEFAULT_LABEL[type],
    description: "",
    placeholder: type === "email" ? "you@example.com" : "",
    required: false,
    options: hasOptions(type) ? ["Option 1", "Option 2"] : [],
    parts: [...(DEFAULT_PARTS[type] ?? [])],
  };
}

/**
 * What to change on a question when its type is switched in the editor.
 * Name and Address get their default parts; going back to a plain type clears them;
 * and a label that was still the old type's default (for example "Short answer") follows the new type.
 */
export function convertFieldType(f: FormField, type: FieldType): Partial<FormField> {
  const patch: Partial<FormField> = { type };
  if (hasOptions(type) && f.options.filter((o) => o.trim()).length < 2) patch.options = ["Option 1", "Option 2"];
  if (!hasOptions(type) && f.allowOther) patch.allowOther = false;
  if (isComposite(type)) {
    patch.parts = f.type === type ? f.parts : [...(DEFAULT_PARTS[type] ?? [])];
    patch.placeholder = "";
  } else if (f.parts.length) {
    patch.parts = [];
  }
  if (f.label.trim() === DEFAULT_LABEL[f.type]) patch.label = DEFAULT_LABEL[type];
  return patch;
}

/* ---------- design ---------- */

export const THEMES: Record<ThemeId, { label: string; accent: string; onAccent: string }> = {
  navy: { label: "Navy", accent: "#14246b", onAccent: "#ffffff" },
  sand: { label: "Sand", accent: "#dfb783", onAccent: "#1b1b1f" },
  green: { label: "Forest", accent: "#0f4a38", onAccent: "#ffffff" },
  berry: { label: "Berry", accent: "#9a3566", onAccent: "#ffffff" },
  black: { label: "Charcoal", accent: "#1c1c1c", onAccent: "#ffffff" },
};

/** `google` is the Google Fonts name to load, so the font shows on every phone, not only on devices that have it installed. */
export const FONTS: Record<FontId, { label: string; body: string; heading: string; google?: string[] }> = {
  clean: {
    label: "Clean and friendly",
    body: "var(--font-inter), Inter, system-ui, sans-serif",
    heading: "var(--font-inter), Inter, system-ui, sans-serif",
    google: ["Inter:wght@400;500;600;700"],
  },
  classic: {
    label: "Classic and elegant",
    body: "'Merriweather', Georgia, 'Times New Roman', serif",
    heading: "'Merriweather', Georgia, 'Times New Roman', serif",
    google: ["Merriweather:wght@400;700"],
  },
  bold: {
    label: "Bold and expressive",
    body: "var(--font-inter), Inter, system-ui, sans-serif",
    heading: "var(--font-dela-gothic-one), 'Dela Gothic One', var(--font-inter), sans-serif",
    google: ["Inter:wght@400;500;600;700", "Dela+Gothic+One"],
  },
};

/* ---------- your own colours, fonts and input boxes ---------- */

export type InputStyleId = "outline" | "filled" | "underline" | "inset" | "raised";

export const INPUT_STYLES: Record<InputStyleId, { label: string; hint: string }> = {
  outline: { label: "Outline", hint: "A thin line around the box" },
  filled: { label: "Filled", hint: "A soft tinted box, no line" },
  underline: { label: "Underline", hint: "Just a line underneath" },
  inset: { label: "Inset", hint: "Looks pressed into the page" },
  raised: { label: "Raised", hint: "Looks lifted off the page" },
};

/**
 * Fonts for labels and inputs. Each one is loaded from Google Fonts (`google`), so it looks the same on every
 * phone and laptop. The names after it are only a backup if the download is blocked.
 */
export const TEXT_FONTS: Record<string, { label: string; family: string; google: string }> = {
  sans: { label: "Clean sans-serif", family: "var(--font-inter), Inter, system-ui, sans-serif", google: "Inter:wght@400;500;600;700" },
  serif: { label: "Classic serif", family: "'Merriweather', Georgia, 'Times New Roman', serif", google: "Merriweather:wght@400;700" },
  rounded: { label: "Friendly rounded", family: "'Nunito', 'Trebuchet MS', system-ui, sans-serif", google: "Nunito:wght@400;600;700" },
  mono: { label: "Typewriter", family: "'Space Mono', 'Courier New', ui-monospace, monospace", google: "Space+Mono:wght@400;700" },
  bold: { label: "Bold display", family: "var(--font-dela-gothic-one), 'Dela Gothic One', var(--font-inter), sans-serif", google: "Dela+Gothic+One" },
};

/** The one Google Fonts address that loads every font a form uses. Null when none are needed. */
export function googleFontsHref(families: (string | undefined)[]): string | null {
  const unique = [...new Set(families.filter((f): f is string => !!f))];
  return unique.length ? `https://fonts.googleapis.com/css2?${unique.map((f) => `family=${f}`).join("&")}&display=swap` : null;
}

export type LogoSize = "sm" | "md" | "lg";
export const LOGO_SIZES: Record<LogoSize, { label: string; cls: string }> = {
  sm: { label: "Small", cls: "h-14 sm:h-16" },
  md: { label: "Medium", cls: "h-24 sm:h-28" },
  lg: { label: "Large", cls: "h-32 sm:h-44" },
};

/** Colours are #rrggbb, or "" to keep the template's own colour. */
export type FormStyle = {
  pageBg: string;
  cardBg: string;
  headerBg: string;
  headerText: string;
  accent: string;
  labelColor: string;
  textColor: string;
  fieldBg: string;
  fieldBorder: string;
  /** "" = same as the main font */
  labelFont: string;
  inputFont: string;
  inputStyle: InputStyleId;
  logoSize: LogoSize;
};

export const DEFAULT_STYLE: FormStyle = {
  pageBg: "",
  cardBg: "",
  headerBg: "",
  headerText: "",
  accent: "",
  labelColor: "",
  textColor: "",
  fieldBg: "",
  fieldBorder: "",
  labelFont: "",
  inputFont: "",
  inputStyle: "outline",
  logoSize: "md",
};

export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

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
  fromName: "",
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
    showIcons: true,
    presentation: "classic",
    shareTitle: "",
    shareDescription: "",
    shareImageUrl: "",
    designId: "",
    kicker: "",
    tagline: "",
    logoUrl: "",
    headerImageUrl: "",
    backgroundImageUrl: "",
    theme: "navy",
    font: "clean",
    style: { ...DEFAULT_STYLE },
    fields: [],
    afterSubmit: { ...DEFAULT_AFTER_SUBMIT },
    confirmationEmail: { ...DEFAULT_CONFIRMATION_EMAIL },
    closedMessage: "This form is no longer accepting responses.",
    availability: { ...DEFAULT_AVAILABILITY },
    notifications: { ...DEFAULT_NOTIFICATIONS, emails: [] },
    ...over,
  };
}

/** Use this when creating a form from a template or an AI draft. */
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
    parts: [],
  }));
}

/* ---------- keeping answers clean while people type ---------- */

const NAME_CHARS = /[^\p{L}\p{M} '.\-’]/gu;
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} '.\-’]*$/u;

/** Text fields: what's allowed in each kind of box. */
export function filterInput(type: FieldType, value: string): string {
  switch (type) {
    case "tel": {
      const cleaned = value.replace(/[^\d+\-\s().]/g, "");
      return ((cleaned.startsWith("+") ? "+" : "") + cleaned.replace(/\+/g, "")).slice(0, 20);
    }
    case "number": {
      let v = value.replace(/[^\d.\-]/g, "");
      const negative = v.startsWith("-");
      v = v.replace(/-/g, "");
      const dot = v.indexOf(".");
      if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, "");
      return ((negative ? "-" : "") + v).slice(0, 20);
    }
    case "email":
      return value.replace(/\s/g, "").slice(0, 254);
    case "url":
      return value.replace(/\s/g, "").slice(0, 2000);
    case "textarea":
      return value.slice(0, 5000);
    case "date":
      return value.slice(0, 10);
    default:
      return value.slice(0, 200);
  }
}

export const filterNamePart = (value: string, max = 60) => value.replace(NAME_CHARS, "").slice(0, max);

export function filterPostal(value: string, country: string) {
  return country.toLowerCase() === "nigeria"
    ? value.replace(/\D/g, "").slice(0, 6)
    : value.replace(/[^A-Za-z0-9 \-]/g, "").toUpperCase().slice(0, 10);
}

const BLOCKED = {
  tel: /[^\d+\-\s().]/,
  number: /[^\d.\-]/,
  name: /[^\p{L}\p{M} '.\-’]/u,
  postalNg: /\D/,
  postal: /[^A-Za-z0-9 \-]/,
};
/** True when the text contains characters that this kind of box doesn't allow (used to show a hint). */
export const hasBlocked = (kind: keyof typeof BLOCKED, value: string) => BLOCKED[kind].test(value);

export const HINTS: Partial<Record<FieldType, string>> = {
  tel: "Numbers only. You can also use + ( ) - and spaces.",
  number: "Numbers only.",
};

export function postalOk(value: string, country: string) {
  switch (country.toLowerCase()) {
    case "nigeria":
      return /^\d{6}$/.test(value);
    case "united states":
      return /^\d{5}(-\d{4})?$/.test(value);
    case "united kingdom":
      return /^[A-Za-z]{1,2}\d[A-Za-z\d]? ?\d[A-Za-z]{2}$/.test(value);
    case "canada":
      return /^[A-Za-z]\d[A-Za-z] ?\d[A-Za-z]\d$/.test(value);
    default:
      return /^[A-Za-z0-9][A-Za-z0-9 \-]{1,9}$/.test(value);
  }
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
    if (isComposite(f.type) && f.parts.length === 0) {
      problems.push(`“${name}” needs at least one part selected.`);
    }
    if (hasOptions(f.type)) {
      const opts = optionsFor(f);
      if (opts.length < 2) problems.push(`“${name}” needs at least two options.`);
      else if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length)
        problems.push(`“${name}” has the same option twice.`);
    }
    if (f.showIf) {
      const controller = form.fields.slice(0, i).find((x) => x.id === f.showIf!.fieldId);
      if (!controller || !canControl(controller)) {
        problems.push(`“${name}” is set to show only for certain answers, but the question that decides it is missing or comes after it.`);
      } else if (!f.showIf.values.every((v) => optionsFor(controller).includes(v))) {
        problems.push(`“${name}” is set to show for an answer that no longer exists in “${controller.label.trim() || "the question above"}”.`);
      }
    }
  });

  const av = form.availability;
  if (av?.opensAt && av.closesAt && Date.parse(av.closesAt) <= Date.parse(av.opensAt)) {
    problems.push("In Availability, the closing time must be after the opening time.");
  }
  if (av?.onePerPerson && !form.fields.some((f) => f.type === "email" && f.required)) {
    problems.push("One response per person needs a required Email question.");
  }

  if (form.notifications?.enabled && !form.notifications.emails.some((e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e))) {
    problems.push("Add at least one valid email address in Notifications, or switch them off.");
  }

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

/**
 * About how long a form takes to fill in, in whole minutes (never less than 1).
 * Worked out from the questions themselves: longer answers and more questions take longer.
 */
export function estimateMinutes(fields: FormField[]): number {
  const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
  const BASE: Partial<Record<FieldType, number>> = {
    text: 8, email: 8, tel: 8, url: 10, number: 6, date: 8, yesno: 4, single: 6, dropdown: 8, multiple: 10,
    name: 12, address: 30, textarea: 40, file: 20,
  };
  let seconds = 0;
  for (const f of fields) {
    if (f.type === "heading") {
      seconds += 2;
      continue;
    }
    seconds += BASE[f.type] ?? 8;
    if (f.type === "single" || f.type === "multiple") seconds += Math.min(8, f.options.length * 0.6);
    seconds += (words(f.label) + words(f.description)) * 0.3; // reading time
  }
  return Math.max(1, Math.round(seconds / 60));
}

/**
 * Splits the questions into pages for the chosen presentation.
 * Classic: one page. Card: one question per page (a section heading stays with the question after it).
 * Multi-step: a new page starts at every section heading.
 */
export function pagesOf(fields: FormField[], mode: PresentationId): FormField[][] {
  if (mode === "card") {
    const pages: FormField[][] = [];
    let waiting: FormField[] = [];
    for (const f of fields) {
      if (f.type === "heading") waiting.push(f);
      else {
        pages.push([...waiting, f]);
        waiting = [];
      }
    }
    if (waiting.length) {
      if (pages.length) pages[pages.length - 1].push(...waiting);
      else pages.push(waiting);
    }
    return pages.length ? pages : [[]];
  }
  if (mode === "steps") {
    const pages: FormField[][] = [];
    let current: FormField[] = [];
    for (const f of fields) {
      if (f.type === "heading" && current.some((x) => x.type !== "heading")) {
        pages.push(current);
        current = [f];
      } else current.push(f);
    }
    if (current.length) pages.push(current);
    return pages.length ? pages : [[]];
  }
  return [fields];
}

/** Checks one submission. The server runs this again on every real response. */
export function validateAnswers(fields: FormField[], answers: Answers, all: FormField[] = fields) {
  const errors: Record<string, string> = {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  for (const f of fields) {
    if (f.type === "heading") continue;
    // Questions hidden by conditional logic are never required and never checked.
    if (!isVisible(f, answers, all)) continue;

    /* Name and Address: each part is checked on its own */
    if (isComposite(f.type)) {
      const country = f.parts.includes("country") ? str(answers[partKey(f.id, "country")]) : "Nigeria";
      for (const p of f.parts) {
        if (p === "lga" && country.toLowerCase() !== "nigeria") continue;
        const key = partKey(f.id, p);
        const v = str(answers[key]);
        if (!v) {
          if (f.required && p !== "middle") errors[key] = "This is required.";
          continue;
        }
        if (f.type === "name" || p === "city") {
          if (v.length > (p === "city" ? 80 : 60) || !NAME_RE.test(v)) errors[key] = "Use letters only.";
        } else if (p === "postal") {
          if (!postalOk(v, country)) errors[key] = "Enter a valid postal code.";
        } else if (v.length > 150) {
          errors[key] = "That's too long.";
        }
      }
      continue;
    }

    const v = answers[f.id];
    const empty = Array.isArray(v) ? v.length === 0 : !v || !v.trim();
    if (empty) {
      if (f.required) errors[f.id] = "This question is required.";
      continue;
    }
    if (Array.isArray(v)) {
      const allowed = optionsFor(f);
      if (f.type !== "multiple" || v.some((x) => !allowed.includes(x) && !(x === OTHER_VALUE && acceptsOther(f)))) {
        errors[f.id] = "Choose from the options.";
      } else if (v.includes(OTHER_VALUE) && !str(answers[otherKey(f.id)])) {
        errors[f.id] = `Type your answer for "${otherLabelOf(f)}".`;
      }
      continue;
    }

    const s = v.trim();
    if (f.type === "email") {
      if (s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) errors[f.id] = "Enter a valid email address.";
    } else if (f.type === "url") {
      if (!isWebUrl(s)) errors[f.id] = "Enter a link starting with http:// or https://";
    } else if (f.type === "number") {
      if (!/^-?\d+(\.\d+)?$/.test(s)) errors[f.id] = "Enter a number, using digits only.";
    } else if (f.type === "tel") {
      const digits = s.replace(/\D/g, "").length;
      if (!/^\+?[\d\s().-]+$/.test(s) || digits < 7 || digits > 15) errors[f.id] = "Enter a valid phone number (7 to 15 digits).";
    } else if (f.type === "date") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) errors[f.id] = "Choose a valid date.";
    } else if (f.type === "file") {
      if (!isFileUrl(s)) errors[f.id] = "Please upload your file again.";
    } else if (f.type === "single" || f.type === "dropdown" || f.type === "yesno") {
      if (s === OTHER_VALUE && acceptsOther(f)) {
        if (!str(answers[otherKey(f.id)])) errors[f.id] = `Type your answer for "${otherLabelOf(f)}".`;
      } else if (!optionsFor(f).includes(s)) {
        errors[f.id] = "Choose one of the options.";
      }
    }
  }
  return errors;
}

/** One answer as readable text. Name and Address join their parts. */
export function answerText(f: FormField, a: Answers): string {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  if (f.type === "name") {
    return NAME_PARTS.filter((p) => f.parts.includes(p.id))
      .map((p) => str(a[partKey(f.id, p.id)]))
      .filter(Boolean)
      .join(" ");
  }
  if (f.type === "address") {
    const order: AddressPart[] = ["street", "city", "lga", "state", "postal", "country"];
    return order
      .filter((p) => f.parts.includes(p))
      .map((p) => str(a[partKey(f.id, p)]))
      .filter(Boolean)
      .join(", ");
  }
  const v = a[f.id];
  return Array.isArray(v) ? v.map((x) => shownChoice(f, a, x)).join(", ") : shownChoice(f, a, v ?? "");
}

/** The "Other" choice is shown with what the person typed, e.g. "Other: 250ml". */
function shownChoice(f: FormField, a: Answers, v: string): string {
  if (v !== OTHER_VALUE) return v;
  const typed = a[otherKey(f.id)];
  const text = typeof typed === "string" ? typed.trim() : "";
  return text ? `${otherLabelOf(f)}: ${text}` : otherLabelOf(f);
}

/** The spreadsheet columns a question produces (Name and Address get one column per part). */
export function fieldColumns(f: FormField): { header: string; value: (a: Answers) => string }[] {
  if (f.type === "heading") return [];
  if (isComposite(f.type)) {
    const meta: { id: string; label: string }[] = f.type === "name" ? NAME_PARTS : ADDRESS_PARTS;
    return meta
      .filter((p) => f.parts.includes(p.id))
      .map((p) => ({
        header: `${f.label} (${p.label})`,
        value: (a: Answers) => {
          const v = a[partKey(f.id, p.id)];
          return typeof v === "string" ? v : "";
        },
      }));
  }
  return [
    {
      header: f.label,
      value: (a: Answers) => {
        const v = a[f.id];
        return Array.isArray(v) ? v.map((x) => shownChoice(f, a, x)).join("; ") : shownChoice(f, a, v ?? "");
      },
    },
  ];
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