"use client";

import { useState } from "react";
import { Inbox } from "lucide-react";
import ResponsesAssistant from "./ResponsesAssistant";
import AnswerValue from "./AnswerValue";
import { CheckinCell, useCheckinDeliveries } from "./CheckinStatus";
import { optionsFor, type FormDoc, type FormField, type FormResponse, answerText, isComposite  } from "@/lib/form-types";

const text = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(", ") : (v ?? ""));

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function Summary({ field, responses }: { field: FormField; responses: FormResponse[] }) {
    const answers = isComposite(field.type)
    ? responses.map((r) => answerText(field, r.answers)).filter(Boolean)
    : responses.map((r) => r.answers[field.id]).filter((v) => v && (!Array.isArray(v) || v.length));
  const isChoice = field.type === "single" || field.type === "multiple" || field.type === "dropdown" || field.type === "yesno";

  return (
    <section className="rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-sm">
      <h3 className="text-lg font-semibold text-[#0b1437]">{field.label || "Untitled question"}</h3>
      <p className="mt-1 text-sm text-[#5b6478]">
        {answers.length} {answers.length === 1 ? "answer" : "answers"}
      </p>

      {isChoice ? (
        <ul className="mt-4 space-y-3">
          {optionsFor(field).map((o) => {
            const count = answers.filter((a) => (Array.isArray(a) ? a.includes(o) : a === o)).length;
            const pct = answers.length ? Math.round((count / answers.length) * 100) : 0;
            return (
              <li key={o}>
                <div className="flex justify-between text-sm text-[#0b1437]">
                  <span>{o}</span>
                  <span className="text-[#5b6478]">
                    {count} · {pct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#edf1f8]">
                  <div className="h-full rounded-full bg-[#14246b]" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        answers.length > 0 && (
          <ul className="mt-4 space-y-2">
            {answers.slice(0, 5).map((a, i) => (
              <li key={i} className="rounded-lg bg-[#f7f9fd] px-4 py-2.5 text-sm text-[#0b1437]">
                <AnswerValue type={field.type} value={text(a)} />
              </li>
            ))}
            {answers.length > 5 && <li className="text-sm text-[#5b6478]">+ {answers.length - 5} more in the Responses table</li>}
          </ul>
        )
      )}
    </section>
  );
}

export default function ResponsesTab({ form, responses }: { form: FormDoc; responses: FormResponse[] }) {
  const [view, setView] = useState<"table" | "summary">("table");
  const [shown, setShown] = useState(50);
  const fields = form.fields.filter((f) => f.type !== "heading");
  const checkin = useCheckinDeliveries(form.id, responses.length);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const weekAgo = Date.now() - 7 * 86_400_000;
  const latest = responses.reduce<string | null>((m, r) => (!m || r.submittedAt > m ? r.submittedAt : m), null);
  const sorted = [...responses].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const stats = [
    { label: "Total responses", value: String(responses.length) },
    { label: "Today", value: String(responses.filter((r) => new Date(r.submittedAt) >= startOfToday).length) },
    { label: "This week", value: String(responses.filter((r) => new Date(r.submittedAt).getTime() >= weekAgo).length) },
    { label: "Most recent", value: latest ? timeAgo(latest) : "—" },
  ];

  const tabBtn = (on: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-medium transition ${
      on ? "bg-white text-[#0b1437] shadow-sm" : "text-[#5b6478] hover:text-[#0b1437]"
    }`;

  return (
    <>
      <h2 className="font-dela text-3xl font-normal text-[#0b1437]">{form.title || "Untitled form"}</h2>
      <p className="mt-2 text-lg text-[#5b6478]">Manage and review every submission from this form.</p>

      <dl className="mt-8 grid overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white shadow-sm sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-[#e3e8f0]">
        {stats.map((s) => (
          <div key={s.label} className="p-6">
            <dt className="text-sm text-[#5b6478]">{s.label}</dt>
            <dd className="mt-2 text-3xl font-semibold tracking-tight text-[#0b1437]" suppressHydrationWarning>
              {s.value}
            </dd>
          </div>
        ))}
      </dl>

      <div role="tablist" aria-label="Responses view" className="mt-8 inline-flex rounded-xl bg-[#edf1f8] p-1">
        <button type="button" role="tab" aria-selected={view === "table"} onClick={() => setView("table")} className={tabBtn(view === "table")}>
          Responses
        </button>
        <button type="button" role="tab" aria-selected={view === "summary"} onClick={() => setView("summary")} className={tabBtn(view === "summary")}>
          Questions &amp; summary
        </button>
      </div>

      {responses.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-[#d9dfeb] bg-white px-6 py-20 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#e3ebfb] text-[#14246b]">
            <Inbox className="size-6" aria-hidden />
          </span>
          <h3 className="mt-5 text-xl font-semibold text-[#0b1437]">No responses yet</h3>
          <p className="mt-2 text-base text-[#5b6478]">
            {form.status === "published"
              ? "Share your form's link to start collecting responses."
              : "Publish this form to start collecting responses."}
          </p>
        </div>
      ) : view === "table" ? (
        <div className="mt-5">
          <div className="overflow-x-auto rounded-2xl border border-[#e3e8f0] bg-white shadow-sm">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-[#e3e8f0] text-xs font-semibold uppercase tracking-wider text-[#5b6478]">
                  <th scope="col" className="whitespace-nowrap px-5 py-4">Submitted</th>
                  {fields.map((f) => (
                    <th key={f.id} scope="col" className="px-5 py-4">
                      {f.label}
                    </th>
                  ))}
                  {checkin.enabled && <th scope="col" className="whitespace-nowrap px-5 py-4">Check-in</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8f0]">
                {sorted.slice(0, shown).map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap px-5 py-4 text-[#5b6478]" suppressHydrationWarning>
                      {new Date(r.submittedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    {fields.map((f) => (
                      <td key={f.id} className="max-w-[18rem] px-5 py-4 align-top text-[#0b1437]">
                        <AnswerValue type={f.type} value={answerText(f, r.answers)} />
                      </td>
                    ))}
                    {checkin.enabled && (
                      <td className="px-5 py-4 align-top">
                        <CheckinCell checkin={checkin} responseId={r.id} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sorted.length > shown && (
            <button
              type="button"
              onClick={() => setShown((n) => n + 50)}
              className="mt-4 text-sm font-medium text-[#14246b] hover:underline"
            >
              Show more
            </button>
          )}
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {fields.map((f) => (
            <Summary key={f.id} field={f} responses={responses} />
          ))}
        </div>
      )}

      {/* Floating "Ask AI" helper */}
      {responses.length > 0 && <ResponsesAssistant formId={form.id} />}
    </>
  );
}