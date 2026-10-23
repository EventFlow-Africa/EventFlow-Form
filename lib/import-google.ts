import { hasOptions } from "./form-types";
import { ALL_CAPABILITIES, sanitizeFormInput } from "./form-validate";
import { HttpError } from "./forms-store";
import type { FormDraft } from "./workspace-data";

/**
 * Reads a Google Form through Google's Forms API (using the signed-in person's own access token)
 * and converts it to an EventFlow draft. No AI is used: the API tells us each question's type.
 *
 * The token is used for this one request and is never stored or logged.
 */

const FORMS_API = "https://forms.googleapis.com/v1/forms/";
export const FILE_ID_RE = /^[A-Za-z0-9_-]{10,120}$/;
export const TOKEN_RE = /^[A-Za-z0-9._~+/=-]{20,4096}$/;

/* ---------- the parts of Google's response we use ---------- */

type GOption = { value?: string; isOther?: boolean; goToAction?: string; goToSectionId?: string };
type GQuestion = {
  required?: boolean;
  choiceQuestion?: { type?: string; options?: GOption[] };
  textQuestion?: { paragraph?: boolean };
  scaleQuestion?: { low?: number; high?: number; lowLabel?: string; highLabel?: string };
  dateQuestion?: { includeTime?: boolean };
  timeQuestion?: unknown;
  fileUploadQuestion?: unknown;
  rowQuestion?: { title?: string };
  grading?: unknown;
};
type GItem = {
  title?: string;
  description?: string;
  questionItem?: { question?: GQuestion };
  questionGroupItem?: { questions?: GQuestion[]; grid?: { columns?: { type?: string; options?: GOption[] } } };
  pageBreakItem?: unknown;
  textItem?: unknown;
  imageItem?: unknown;
  videoItem?: unknown;
};
export type GForm = { info?: { title?: string; documentTitle?: string; description?: string }; items?: GItem[] };

type RawField = {
  type: string;
  label: string;
  description?: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
};

/* ---------- fetching ---------- */

export async function fetchGoogleForm(accessToken: string, fileId: string): Promise<GForm> {
  let res: Response;
  try {
    res = await fetch(FORMS_API + encodeURIComponent(fileId), {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new HttpError(502, "We couldn't reach Google. Please try again.");
  }

  if (res.status === 401) {
    throw new HttpError(401, "Your Google sign-in expired. Please connect to Google again.");
  }
  if (res.status === 404) {
    throw new HttpError(404, "We couldn't find that form. Choose it again.");
  }
  if (res.status === 403) {
    // Usually: the Forms API isn't switched on for your Google Cloud project, or the form wasn't shared with the app.
    console.error("[import-google] Google refused (403):", (await res.text().catch(() => "")).slice(0, 300));
    throw new HttpError(403, "Google wouldn't let us read that form. Choose it again and allow access when asked.");
  }
  if (!res.ok) {
    console.error("[import-google] Google error:", res.status);
    throw new HttpError(502, "Google couldn't send that form. Please try again.");
  }
  return (await res.json()) as GForm;
}

/* ---------- converting ---------- */

const guessText = (label: string) =>
  /e-?mail/i.test(label)
    ? "email"
    : /\b(phone|mobile|whatsapp|tel(ephone)?)\b/i.test(label)
      ? "tel"
      : /\b(website|url|link)\b/i.test(label)
        ? "url"
        : "text";

function optionValues(options: GOption[] | undefined, notes: Set<string>): string[] {
  return (options ?? [])
    .map((o) => {
      if (o.isOther) {
        notes.add("An “Other” answer choice became a normal option called Other.");
        return "Other";
      }
      return (o.value ?? "").trim();
    })
    .filter(Boolean);
}

function mapQuestion(q: GQuestion, title: string, description: string, notes: Set<string>): RawField | null {
  const label = title || "Untitled question";
  const base = { label, description, required: !!q.required };

  if (q.choiceQuestion) {
    const kind = q.choiceQuestion.type;
    const type = kind === "CHECKBOX" ? "multiple" : kind === "DROP_DOWN" ? "dropdown" : "single";
    return { ...base, type, options: optionValues(q.choiceQuestion.options, notes) };
  }
  if (q.textQuestion) {
    return q.textQuestion.paragraph ? { ...base, type: "textarea" } : { ...base, type: guessText(label) };
  }
  if (q.scaleQuestion) {
    const low = Number.isFinite(q.scaleQuestion.low) ? Number(q.scaleQuestion.low) : 1;
    const high = Math.min(Number.isFinite(q.scaleQuestion.high) ? Number(q.scaleQuestion.high) : 5, low + 10);
    const options: string[] = [];
    for (let n = low; n <= high; n++) {
      const edge = n === low ? q.scaleQuestion.lowLabel : n === high ? q.scaleQuestion.highLabel : "";
      options.push(edge ? `${n} (${edge.trim()})` : String(n));
    }
    notes.add("Rating scales became single-choice questions.");
    return { ...base, type: "single", options };
  }
  if (q.dateQuestion) {
    if (q.dateQuestion.includeTime) notes.add("A date question that also asked for a time now asks for the date only.");
    return { ...base, type: "date" };
  }
  if (q.timeQuestion) {
    notes.add("Time questions became short text questions.");
    return { ...base, type: "text" };
  }
  if (q.fileUploadQuestion) {
    notes.add(`The file upload question “${label}” wasn't brought over.`);
    return null;
  }
  return null;
}

/** The form as fields, before EventFlow's own cleaning. Exported so it can be tested. */
export function mapGoogleForm(form: GForm): { title: string; description: string; fields: RawField[]; notes: string[] } {
  const notes = new Set<string>();
  const fields: RawField[] = [];
  let sawLogic = false;
  let sawGrading = false;

  for (const item of form.items ?? []) {
    const title = (item.title ?? "").trim();
    const description = (item.description ?? "").trim();

    if (item.questionItem?.question) {
      const q = item.questionItem.question;
      const field = mapQuestion(q, title, description, notes);
      if (field) fields.push(field);
      if (q.grading) sawGrading = true;
      if (q.choiceQuestion?.options?.some((o) => o.goToAction || o.goToSectionId)) sawLogic = true;
    } else if (item.questionGroupItem) {
      const group = item.questionGroupItem;
      const kind = group.grid?.columns?.type === "CHECKBOX" ? "multiple" : "single";
      const columns = optionValues(group.grid?.columns?.options, notes);
      let rows = (group.questions ?? []).filter((r) => r.rowQuestion?.title?.trim());
      if (rows.length > 15) {
        notes.add("A grid with more than 15 rows was shortened to its first 15 rows.");
        rows = rows.slice(0, 15);
      }
      for (const r of rows) {
        const row = r.rowQuestion!.title!.trim();
        fields.push({
          type: kind,
          label: title ? `${title} — ${row}` : row,
          required: !!r.required,
          options: columns,
        });
      }
      notes.add("Grid questions became one question for each row.");
    } else if (item.pageBreakItem || item.textItem) {
      if (title) fields.push({ type: "heading", label: title, description });
    } else if (item.imageItem || item.videoItem) {
      notes.add("Images and videos in the form weren't brought over.");
    }
  }

  if (sawLogic) notes.add("Skip rules and section logic weren't brought over.");
  if (sawGrading) notes.add("Quiz scoring and answer keys weren't brought over.");

  return {
    title: (form.info?.title || form.info?.documentTitle || "Imported form").trim(),
    description: (form.info?.description ?? "").trim(),
    fields,
    notes: [...notes].slice(0, 8).map((n) => n.slice(0, 300)),
  };
}

/** Google Form → EventFlow draft, cleaned with the same rules as the editor and the AI import. */
export function googleFormToDraft(form: GForm): { draft: FormDraft; notes: string[] } {
  const mapped = mapGoogleForm(form);
  const clean = sanitizeFormInput(
    { title: mapped.title, description: mapped.description, fields: mapped.fields },
    ALL_CAPABILITIES,
  );

  const fields = clean.fields
    .filter((f) => f.type === "heading" || f.label.trim())
    .map((f) => {
      if (!hasOptions(f.type)) return { ...f, options: [] };
      const opts = f.options.map((o) => o.trim()).filter(Boolean);
      return { ...f, options: opts.length >= 2 ? opts : ["Option 1", "Option 2"] };
    });

  if (!fields.some((f) => f.type !== "heading")) {
    throw new HttpError(422, "That form doesn't have any questions we can bring over.");
  }

  return {
    draft: { title: clean.title, description: clean.description || undefined, fields },
    notes: mapped.notes,
  };
}