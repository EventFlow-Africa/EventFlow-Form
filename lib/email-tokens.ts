/*
  Personalising emails: {{first_name}}, {{last_name}}, {{Phone number}} and so on.
  Place at: lib/email-tokens.ts   (safe to import from the browser and the server)
*/

import { answerText, partKey, type Answers, type FormField } from "./form-types";

export type Token = { key: string; label: string };

/** Always available. They come from the form's Name question (or a text question called "name"). */
export const BASE_TOKENS: Token[] = [
  { key: "first_name", label: "First name" },
  { key: "last_name", label: "Last name" },
  { key: "full_name", label: "Full name" },
  { key: "form", label: "Form title" },
];

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const builtIn = (s: string) => norm(s).replace(/[ -]/g, "_");
const loose = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const RESERVED = new Set(["name", "first_name", "middle_name", "last_name", "full_name", "form"]);

/** The buttons to show in the editor: the basics plus one for each question on the form. */
export function tokensForFields(fields: FormField[]): Token[] {
  const seen = new Set<string>();
  const extra: Token[] = [];
  for (const f of fields) {
    if (f.type === "heading" || f.type === "name") continue;
    const label = f.label.replace(/[{}]/g, "").trim();
    if (!label || label.length > 60) continue;
    const k = norm(label);
    if (seen.has(k) || RESERVED.has(builtIn(label))) continue;
    seen.add(k);
    extra.push({ key: label, label });
  }
  return [...BASE_TOKENS, ...extra];
}

function nameParts(fields: FormField[], answers: Answers) {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const nameField = fields.find((f) => f.type === "name");
  if (nameField) {
    return {
      first: str(answers[partKey(nameField.id, "first")]),
      middle: str(answers[partKey(nameField.id, "middle")]),
      last: str(answers[partKey(nameField.id, "last")]),
    };
  }
  const textField = fields.find((f) => f.type === "text" && /name/i.test(f.label));
  const words = textField ? str(answers[textField.id]).split(/\s+/).filter(Boolean) : [];
  return {
    first: words[0] ?? "",
    middle: words.length > 2 ? words.slice(1, -1).join(" ") : "",
    last: words.length > 1 ? words[words.length - 1] : "",
  };
}

/** Replaces every {{token}} with what this person answered. Unknown tokens become empty. */
export function renderTokens(text: string, ctx: { fields: FormField[]; answers: Answers; formTitle: string }): string {
  const n = nameParts(ctx.fields, ctx.answers);
  const full = [n.first, n.middle, n.last].filter(Boolean).join(" ");

  return text.replace(/\{\{\s*([^{}]{1,80}?)\s*\}\}/g, (_m, raw: string) => {
    switch (builtIn(raw)) {
      case "name":
      case "first_name":
        return n.first || "there";
      case "middle_name":
        return n.middle;
      case "last_name":
        return n.last;
      case "full_name":
        return full || "there";
      case "form":
        return ctx.formTitle;
    }
    const usable = ctx.fields.filter((f) => f.type !== "heading");
    // Exact label first; then ignoring capitals, spaces and punctuation ("?", ":" ...), so a small
    // edit to the question's wording doesn't blank the answer out.
    const field =
      usable.find((f) => norm(f.label) === norm(raw)) ??
      usable.find((f) => loose(f.label) !== "" && loose(f.label) === loose(raw));
    return field ? answerText(field, ctx.answers) : "";
  });
}