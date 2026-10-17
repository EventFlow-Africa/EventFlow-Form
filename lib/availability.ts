import type { FormDraft } from "@/lib/form-store";

export type ClosedReason = "draft" | "limit" | "date";

export const CLOSED_LABEL: Record<ClosedReason, string> = {
  draft: "the form is a draft",
  limit: "the response limit has been reached",
  date: "the close date has passed",
};

/** Why a form can't take responses right now, or null if it is open. */
export function closedReason(form: FormDraft, responseCount: number, now: number): ClosedReason | null {
  if (form.status !== "published") return "draft";
  if (form.responseLimit && responseCount >= form.responseLimit) return "limit";
  if (form.closesAt) {
    const t = Date.parse(form.closesAt); // no time zone in the text, so it is read as local time
    if (!Number.isNaN(t) && now >= t) return "date";
  }
  return null;
}

/** Formats a Date for <input type="datetime-local">. */
export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}