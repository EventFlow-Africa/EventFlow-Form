import type { FormDraft } from "@/lib/form-store";
import { answerText, type FormResponse } from "@/lib/response-store";

/** Quotes a cell, and neutralises values a spreadsheet could run as a formula. */
function cell(value: string) {
  let s = value;
  if (/^(?:[=@\t\r]|[+-](?![\d\s().-]))/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportResponsesCsv(form: FormDraft, responses: FormResponse[]) {
  const header = ["Submission ID", "Submitted at", "Checked in at", ...form.fields.map((f) => f.label)];
  const rows = responses.map((r) => [
    r.id,
    r.submittedAt,
    r.checkedInAt ?? "",
    ...form.fields.map((f) => answerText(r.answers[f.id])),
  ]);
  const csv = "\uFEFF" + [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");

  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${form.slug}-responses.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}