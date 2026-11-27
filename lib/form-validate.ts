import {
  DEFAULT_AFTER_SUBMIT,
  DEFAULT_AVAILABILITY,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_CONFIRMATION_EMAIL,
  DEFAULT_PARTS,
  DEFAULT_STYLE,
  FONTS,
  HEX_RE,
  INPUT_STYLES,
  LOGO_SIZES,
  TEXT_FONTS,
  PRESENTATIONS,
  PURPOSES,
  THEMES,
  TYPE_LABEL,
  allowedParts,
  canControl,
  hasOptions,
  isMediaUrl,
  isWebUrl,
  type AfterSubmit,
  type Availability,
  type Notifications,
  type FieldType,
  type FontId,
  type FormDoc,
  type FormField,
  type FormStyle,
  type InputStyleId,
  type LogoSize,
  type PresentationId,
  type ThemeId,
} from "./form-types";
import type { Capabilities } from "./plans";
import { isDesignId } from "./form-designs";

export const ALL_CAPABILITIES: Capabilities = {
  branding: true,
  redirects: true,
  confirmationEmail: true,
  conditionalRedirects: true,
  embed: true,
};

/** The parts of a form the editor is allowed to change. */
export type EditableForm = Pick<
  FormDoc,
  | "title" | "description" | "purpose" | "submitText" | "showLogo" | "showIcons" | "presentation" | "shareTitle" | "shareDescription" | "shareImageUrl" | "designId" | "kicker" | "tagline"
  | "logoUrl" | "headerImageUrl" | "backgroundImageUrl" | "theme" | "font" | "style" | "fields" | "afterSubmit"
  | "confirmationEmail" | "closedMessage" | "availability" | "notifications"
>;

const FIELD_TYPES = Object.keys(TYPE_LABEL) as FieldType[];
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const str = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
const url = (v: unknown) => {
  const s = str(v, 2000).trim();
  return s && isWebUrl(s) ? s : "";
};
/** Images must be our own uploads. Pasted links are never accepted. */
const media = (v: unknown) => {
  const s = str(v, 300).trim();
  return isMediaUrl(s) ? s : "";
};

/** Never trust the browser: keep only known fields, limit sizes, and apply the plan's rules. */
export function sanitizeFormInput(input: unknown, caps: Capabilities): EditableForm {
  const d = obj(input);

  /* questions */
  const seen = new Set<string>();
  const fields: FormField[] = [];
  for (const raw of (Array.isArray(d.fields) ? d.fields : []).slice(0, 100)) {
    const f = obj(raw);
    const type = FIELD_TYPES.includes(f.type as FieldType) ? (f.type as FieldType) : "text";
    let id = typeof f.id === "string" && ID_RE.test(f.id) ? f.id : crypto.randomUUID();
    if (seen.has(id)) id = crypto.randomUUID();
    seen.add(id);

    // Name and Address: keep only known parts, in order. Missing means "use the defaults".
    const allowed = allowedParts(type);
    const given = Array.isArray(f.parts) ? f.parts.filter((p): p is string => typeof p === "string") : null;
    const parts = !allowed.length ? [] : given ? allowed.filter((p) => given.includes(p)) : [...(DEFAULT_PARTS[type] ?? [])];

    // Conditional logic: only an EARLIER single choice, dropdown or yes/no question can decide this one.
    const sf = obj(f.showIf);
    const controller = typeof sf.fieldId === "string" ? fields.find((x) => x.id === sf.fieldId) : undefined;
    const showValues = Array.isArray(sf.values)
      ? [...new Set(sf.values.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 200)))].slice(0, 50)
      : [];
    const showIf = controller && canControl(controller) && showValues.length ? { fieldId: controller.id, values: showValues } : undefined;

    fields.push({
      id,
      type,
      label: str(f.label, 300),
      description: str(f.description, 1000),
      placeholder: str(f.placeholder, 300),
      required: type === "heading" ? false : f.required === true,
      options: Array.isArray(f.options) ? f.options.slice(0, 50).map((o) => str(o, 200)) : [],
      parts,
      allowOther: hasOptions(type) && f.allowOther === true,
      otherLabel: str(f.otherLabel, 40).trim() || "Other",
      ...(showIf ? { showIf } : {}),
    });
  }

  /* after submit */
  const a = obj(d.afterSubmit);
  let mode: AfterSubmit["mode"] = a.mode === "redirect" || a.mode === "conditional" ? a.mode : "message";
  if (mode === "redirect" && !caps.redirects) mode = "message";
  if (mode === "conditional" && !caps.conditionalRedirects) mode = "message";
  const afterSubmit: AfterSubmit = {
    mode,
    heading: str(a.heading, 200, DEFAULT_AFTER_SUBMIT.heading),
    message: str(a.message, 2000, DEFAULT_AFTER_SUBMIT.message),
    nextStep: str(a.nextStep, 500),
    redirectUrl: url(a.redirectUrl),
    conditionalFieldId: str(a.conditionalFieldId, 64),
    rules: (Array.isArray(a.rules) ? a.rules : []).slice(0, 50).map((r) => {
      const x = obj(r);
      return { option: str(x.option, 200), url: url(x.url) };
    }),
    fallbackUrl: url(a.fallbackUrl),
  };

  /* confirmation email */
  const e = obj(d.confirmationEmail);
  const confirmationEmail = {
    enabled: caps.confirmationEmail && e.enabled === true,
    // The sender name people see. No line breaks or brackets, so it can't break the email's From line.
    fromName: str(e.fromName, 60).replace(/["<>\\\r\n,;]/g, " ").replace(/\s+/g, " ").trim(),
    subject: str(e.subject, 200, DEFAULT_CONFIRMATION_EMAIL.subject),
    message: str(e.message, 5000, DEFAULT_CONFIRMATION_EMAIL.message),
  };

  /* availability */
  const av = obj(d.availability);
  const when = (x: unknown) => {
    const s = str(x, 40).trim();
    const t = s ? Date.parse(s) : NaN;
    return Number.isNaN(t) ? "" : new Date(t).toISOString();
  };
  const availability: Availability = {
    ...DEFAULT_AVAILABILITY,
    opensAt: when(av.opensAt),
    closesAt: when(av.closesAt),
    onePerPerson: av.onePerPerson === true,
  };

  /* notifications: who gets an email when someone submits (off by default) */
  const nf = obj(d.notifications);
  const emails = [
    ...new Set(
      (Array.isArray(nf.emails) ? nf.emails : [])
        .map((x) => str(x, 254).trim().toLowerCase())
        .filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)),
    ),
  ].slice(0, 5);
  const notifications: Notifications = { ...DEFAULT_NOTIFICATIONS, enabled: nf.enabled === true, emails };

  /* design: free on every plan */
  const theme: ThemeId = typeof d.theme === "string" && d.theme in THEMES ? (d.theme as ThemeId) : "navy";
  const font: FontId = typeof d.font === "string" && d.font in FONTS ? (d.font as FontId) : "clean";

  const sd = obj(d.style);
  const color = (x: unknown) => (typeof x === "string" && HEX_RE.test(x.trim()) ? x.trim().toLowerCase() : "");
  const pickFont = (x: unknown) => (typeof x === "string" && x in TEXT_FONTS ? x : "");
  const style: FormStyle = {
    ...DEFAULT_STYLE,
    pageBg: color(sd.pageBg),
    cardBg: color(sd.cardBg),
    headerBg: color(sd.headerBg),
    headerText: color(sd.headerText),
    accent: color(sd.accent),
    labelColor: color(sd.labelColor),
    textColor: color(sd.textColor),
    fieldBg: color(sd.fieldBg),
    fieldBorder: color(sd.fieldBorder),
    labelFont: pickFont(sd.labelFont),
    inputFont: pickFont(sd.inputFont),
    inputStyle: typeof sd.inputStyle === "string" && sd.inputStyle in INPUT_STYLES ? (sd.inputStyle as InputStyleId) : "outline",
    logoSize: typeof sd.logoSize === "string" && sd.logoSize in LOGO_SIZES ? (sd.logoSize as LogoSize) : "md",
  };

  return {
    title: str(d.title, 120, "Untitled form"),
    description: str(d.description, 1000),
    purpose: typeof d.purpose === "string" && PURPOSES.includes(d.purpose) ? d.purpose : "General",
    submitText: str(d.submitText, 60, "Submit"),
    showLogo: caps.branding ? d.showLogo !== false : true,
    showIcons: d.showIcons !== false,
    presentation:
      typeof d.presentation === "string" && d.presentation in PRESENTATIONS ? (d.presentation as PresentationId) : "classic",
    shareTitle: str(d.shareTitle, 70).trim(),
    shareDescription: str(d.shareDescription, 160).trim(),
    shareImageUrl: media(d.shareImageUrl),
    designId: typeof d.designId === "string" && isDesignId(d.designId) ? d.designId : "",
    kicker: str(d.kicker, 80).trim(),
    tagline: str(d.tagline, 120).trim(),
    logoUrl: media(d.logoUrl),
    headerImageUrl: media(d.headerImageUrl),
    backgroundImageUrl: media(d.backgroundImageUrl),
    theme,
    font,
    style,
    fields,
    afterSubmit,
    confirmationEmail,
    closedMessage: str(d.closedMessage, 500, "This form is no longer accepting responses."),
    availability,
    notifications,
  };
}