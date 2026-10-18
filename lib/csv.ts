import type { FormDoc, FormResponse } from "./form-types";

/** Quote a CSV cell, and stop spreadsheet apps from running cells that start with = + - @ */
export function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, rows: string[][]) {
  const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportFormResponses(form: FormDoc, responses: FormResponse[]) {
  const fields = form.fields.filter((f) => f.type !== "heading");
  const rows = [
    ["Submitted", ...fields.map((f) => f.label)],
    ...responses.map((r) => [
      new Date(r.submittedAt).toISOString(),
      ...fields.map((f) => {
        const v = r.answers[f.id];
        return Array.isArray(v) ? v.join("; ") : (v ?? "");
      }),
    ]),
  ];
  downloadCsv(`${form.slug || "form"}-responses-${new Date().toISOString().slice(0, 10)}.csv`, rows);
}