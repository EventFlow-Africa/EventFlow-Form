import type { EditorField } from "@/lib/form-store";
import type { Answer } from "@/lib/response-store";

export const isChoiceLike = (f: EditorField) =>
  f.type === "single_choice" || f.type === "multiple_choice" || f.type === "dropdown" || f.type === "yes_no";

export const choicesOf = (f: EditorField) => (f.type === "yes_no" ? ["Yes", "No"] : f.options);

/** Earlier choice questions that a question at this position can depend on. */
export const possibleSources = (fields: EditorField[], index: number) => fields.slice(0, index).filter(isChoiceLike);

/** The questions to show right now, given the answers so far. */
export function visibleFields(fields: EditorField[], values: Record<string, Answer>) {
  const shown = new Set<string>();
  const out: EditorField[] = [];
  fields.forEach((f, i) => {
    let visible = true;
    const c = f.showIf;
    if (c) {
      const at = fields.findIndex((x) => x.id === c.fieldId);
      if (at >= 0 && at < i) {
        const v = values[c.fieldId];
        visible = shown.has(c.fieldId) && (Array.isArray(v) ? v.includes(c.equals) : v === c.equals);
      }
    }
    if (visible) {
      shown.add(f.id);
      out.push(f);
    }
  });
  return out;
}

/** A plain-language message if any question's rules are broken, otherwise null. */
export function fieldProblems(fields: EditorField[]): string | null {
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const name = `"${f.label.trim() || "Untitled question"}"`;
    if (f.showIf) {
      const at = fields.findIndex((x) => x.id === f.showIf!.fieldId);
      if (at < 0 || at >= i) return `${name} depends on a question that is missing or comes after it.`;
      if (!choicesOf(fields[at]).includes(f.showIf.equals)) return `${name} depends on an answer that no longer exists.`;
    }
    if (f.min != null && f.max != null && f.min > f.max) return `${name} has a minimum higher than its maximum.`;
  }
  return null;
}