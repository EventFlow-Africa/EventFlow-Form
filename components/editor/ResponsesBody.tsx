"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Download, Inbox, Search, Trash2, X } from "lucide-react";
import { CHOICE_TYPES } from "@/lib/ai-form";
import { exportResponsesCsv } from "@/lib/csv";
import type { FormDraft } from "@/lib/form-store";
import { answerText, deleteResponse, listResponses, type FormResponse } from "@/lib/response-store";
import { useFormEditor } from "./FormProvider";
import { inputClass } from "./ui";

type Range = "all" | "today" | "7d" | "30d";
const DAY = 86_400_000;

const shortId = (r: FormResponse) => r.id.slice(0, 8).toUpperCase();
const fullDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

function ago(iso: string, now: number) {
  const mins = Math.floor((now - Date.parse(iso)) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
}

export function ResponsesBody() {
  const { form } = useFormEditor();
  const [responses, setResponses] = useState<FormResponse[] | null>(null);
  const [now, setNow] = useState(0);
  const [view, setView] = useState<"responses" | "summary">("responses");
  const [query, setQuery] = useState("");
  const [range, setRange] = useState<Range>("all");
  const [open, setOpen] = useState<FormResponse | null>(null);

  useEffect(() => {
    const load = () => {
      setResponses(listResponses(form.id));
      setNow(Date.now());
    };
    load();
    window.addEventListener("storage", load); // updates when the live form is filled in another tab
    return () => window.removeEventListener("storage", load);
  }, [form.id]);

  const all = responses ?? [];
  const stats = useMemo(() => {
    const midnight = new Date(now).setHours(0, 0, 0, 0);
    return {
      total: all.length,
      today: all.filter((r) => Date.parse(r.submittedAt) >= midnight).length,
      week: all.filter((r) => Date.parse(r.submittedAt) >= now - 7 * DAY).length,
      latest: all[0]?.submittedAt,
    };
  }, [all, now]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const midnight = new Date(now).setHours(0, 0, 0, 0);
    const since = range === "today" ? midnight : range === "7d" ? now - 7 * DAY : range === "30d" ? now - 30 * DAY : 0;
    return all.filter((r) => {
      if (Date.parse(r.submittedAt) < since) return false;
      if (!q) return true;
      return r.id.toLowerCase().includes(q) || Object.values(r.answers).some((a) => answerText(a).toLowerCase().includes(q));
    });
  }, [all, query, range, now]);

  const remove = (r: FormResponse) => {
    if (!window.confirm("Delete this response? This can't be undone.")) return;
    deleteResponse(form.id, r.id);
    setResponses((list) => (list ?? []).filter((x) => x.id !== r.id));
    setOpen(null);
  };

  if (responses === null) return <div className="p-8 text-sm text-ink/60">Loading responses</div>;

  const cols = form.fields.slice(0, 3);

  return (
    <div className="bg-mist p-4 sm:p-8 lg:h-full lg:overflow-y-auto">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-dela text-2xl sm:text-3xl">{form.name.trim() || "Untitled form"}</h2>
            <p className="mt-2 text-ink/70">Manage and review every submission from this form.</p>
          </div>
          <button
            type="button"
            onClick={() => exportResponsesCsv(form, all)}
            disabled={all.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo disabled:opacity-40"
          >
            <Download className="size-4" /> Export CSV
          </button>
        </div>

        <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-2xl border border-black/[0.08] bg-white lg:grid-cols-4">
          {[
            ["Total responses", String(stats.total)],
            ["Today", String(stats.today)],
            ["This week", String(stats.week)],
            ["Most recent", stats.latest ? ago(stats.latest, now) : "None yet"],
          ].map(([label, value], i) => (
            <div key={label} className={`p-5 ${i % 2 === 1 ? "border-l border-black/[0.08]" : ""} ${i > 1 ? "border-t border-black/[0.08] lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
              <dt className="text-sm text-ink/60">{label}</dt>
              <dd className="font-dela mt-1 text-2xl">{value}</dd>
            </div>
          ))}
        </dl>

        {all.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white px-6 py-16 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-soft text-indigo"><Inbox className="size-5" /></span>
            <h3 className="mt-4 font-semibold">No responses yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-ink/70">
              {form.status === "published" ? "Share your form link to start collecting responses." : "Publish this form to start collecting responses."}
            </p>
            <Link href={`/forms/${form.id}/settings`} className="mt-5 inline-flex rounded-full border border-black/[0.08] px-5 py-2.5 text-sm font-semibold hover:border-ink">
              Go to sharing
            </Link>
          </div>
        ) : (
          <>
            <div role="tablist" aria-label="Responses view" className="mt-6 inline-flex rounded-xl bg-black/5 p-1">
              {([["responses", "Responses"], ["summary", "Questions & summary"]] as const).map(([id, label]) => (
                <button key={id} role="tab" type="button" aria-selected={view === id} onClick={() => setView(id)}
                  className={`rounded-lg px-4 py-2 text-sm font-medium ${view === id ? "bg-white shadow-sm" : "text-ink/60 hover:text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>

            {view === "summary" ? (
              <Summary form={form} responses={all} />
            ) : (
              <>
                <div className="mt-4 flex flex-wrap gap-3">
                  <div className="relative min-w-[14rem] flex-1">
                    <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink/50" />
                    <input type="search" aria-label="Search responses" placeholder="Search responses" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} pl-11`} />
                  </div>
                  <select aria-label="Filter by date" value={range} onChange={(e) => setRange(e.target.value as Range)} className={`${inputClass} w-auto`}>
                    <option value="all">All time</option>
                    <option value="today">Today</option>
                    <option value="7d">Last 7 days</option>
                    <option value="30d">Last 30 days</option>
                  </select>
                </div>

                <div className="mt-4 overflow-x-auto rounded-2xl border border-black/[0.08] bg-white">
                  <table className="w-full min-w-[40rem] text-left text-sm">
                    <thead>
                      <tr className="border-b border-black/[0.08] text-ink/60">
                        <th className="px-5 py-3 font-medium">ID</th>
                        {cols.map((f) => <th key={f.id} className="px-3 py-3 font-medium">{f.label}</th>)}
                        <th className="px-3 py-3 font-medium">Submitted</th>
                        <th className="w-12" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.08]">
                      {visible.map((r) => (
                        <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer hover:bg-mist">
                          <td className="px-5 py-3.5">
                            <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(r); }} className="font-mono text-xs text-ink/70 hover:text-indigo" aria-label={`Open response ${shortId(r)}`}>
                              {shortId(r)}
                            </button>
                          </td>
                          {cols.map((f) => <td key={f.id} className="max-w-[14rem] truncate px-3 py-3.5">{answerText(r.answers[f.id]) || "—"}</td>)}
                          <td className="whitespace-nowrap px-3 py-3.5 text-ink/60">{fullDate(r.submittedAt)}</td>
                          <td className="px-3">
                            <button type="button" aria-label={`Delete response ${shortId(r)}`} onClick={(e) => { e.stopPropagation(); remove(r); }} className="grid size-8 place-items-center rounded-lg text-ink/50 hover:bg-red-50 hover:text-red-600">
                              <Trash2 className="size-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {visible.length === 0 && <p className="px-5 py-10 text-center text-sm text-ink/60">No responses match your search.</p>}
                </div>
                <p className="mt-3 text-sm text-ink/60">Showing {visible.length} of {all.length}</p>
              </>
            )}
          </>
        )}
      </div>

      {open && <Drawer form={form} response={open} onClose={() => setOpen(null)} onDelete={() => remove(open)} />}
    </div>
  );
}

function Drawer({ form, response, onClose, onDelete }: { form: FormDraft; response: FormResponse; onClose: () => void; onDelete: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <aside role="dialog" aria-modal="true" aria-label="Response details" className="relative h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg hover:bg-black/5"><X className="size-4" /></button>
        <h3 className="font-dela text-xl">Response {shortId(response)}</h3>
        <p className="mt-1 text-sm text-ink/60">Submitted {fullDate(response.submittedAt)}</p>
        <dl className="mt-6 space-y-5">
          {form.fields.map((f) => (
            <div key={f.id}>
              <dt className="text-sm text-ink/60">{f.label}</dt>
              <dd className="mt-0.5 break-words">{answerText(response.answers[f.id]) || "—"}</dd>
            </div>
          ))}
          <div>
            <dt className="text-sm text-ink/60">Submission ID</dt>
            <dd className="mt-0.5 font-mono text-xs">{response.id}</dd>
          </div>
        </dl>
        <div className="mt-8 flex gap-3">
          <button type="button" onClick={onClose} className="rounded-full border border-black/[0.08] px-5 py-2.5 text-sm font-semibold hover:border-ink">Close</button>
          <button type="button" onClick={onDelete} className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"><Trash2 className="size-4" /> Delete</button>
        </div>
      </aside>
    </div>
  );
}

function Summary({ form, responses }: { form: FormDraft; responses: FormResponse[] }) {
  return (
    <div className="mt-4 space-y-4">
      {form.fields.map((f) => {
        const choiceLike = CHOICE_TYPES.includes(f.type) || f.type === "yes_no";
        const given = responses.map((r) => r.answers[f.id]).filter((a) => answerText(a).trim() !== "");
        return (
          <section key={f.id} className="rounded-2xl border border-black/[0.08] bg-white p-5">
            <h3 className="font-semibold">{f.label}</h3>
            <p className="mt-0.5 text-sm text-ink/60">{given.length} of {responses.length} answered</p>
            {choiceLike ? (
              <ul className="mt-4 space-y-3">
                {(f.type === "yes_no" ? ["Yes", "No"] : f.options).map((o) => {
                  const n = given.filter((a) => (Array.isArray(a) ? a.includes(o) : a === o)).length;
                  const pct = responses.length ? Math.round((n / responses.length) * 100) : 0;
                  return (
                    <li key={o}>
                      <div className="flex justify-between text-sm"><span>{o}</span><span className="text-ink/60">{n} ({pct}%)</span></div>
                      <div className="mt-1 h-2 rounded-full bg-black/5"><div className="h-2 rounded-full bg-indigo" style={{ width: `${pct}%` }} /></div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              given.length > 0 && (
                <ul className="mt-3 space-y-1.5 text-sm text-ink/70">
                  {given.slice(0, 3).map((a, i) => <li key={i} className="truncate rounded-lg bg-mist px-3 py-2">{answerText(a)}</li>)}
                </ul>
              )
            )}
          </section>
        );
      })}
    </div>
  );
}