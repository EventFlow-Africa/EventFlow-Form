"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Inbox, Search, Undo2 } from "lucide-react";
import { answerText, listResponses, setCheckedIn, type FormResponse } from "@/lib/response-store";
import { useFormEditor } from "./FormProvider";
import { inputClass } from "./ui";

type Filter = "all" | "waiting" | "in";

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function CheckInBody() {
  const { form } = useFormEditor();
  const [responses, setResponses] = useState<FormResponse[] | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    const load = () => setResponses(listResponses(form.id));
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [form.id]);

  const all = useMemo(() => responses ?? [], [responses]);
  const inCount = all.filter((r) => r.checkedInAt).length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((r) => {
      if (filter === "waiting" && r.checkedInAt) return false;
      if (filter === "in" && !r.checkedInAt) return false;
      if (!q) return true;
      return r.id.toLowerCase().includes(q) || Object.values(r.answers).some((a) => answerText(a).toLowerCase().includes(q));
    });
  }, [all, query, filter]);

  function toggle(r: FormResponse) {
    const on = !r.checkedInAt;
    setCheckedIn(form.id, r.id, on);
    setResponses((list) => (list ?? []).map((x) => (x.id === r.id ? { ...x, checkedInAt: on ? new Date().toISOString() : null } : x)));
  }

  if (responses === null) return <div className="p-8 text-sm text-ink/60">Loading</div>;

  const [first, second] = form.fields;

  return (
    <div className="bg-mist p-4 sm:p-8 lg:h-full lg:overflow-y-auto">
      <div className="mx-auto max-w-2xl">
        <h2 className="font-dela text-2xl sm:text-3xl">Check-in</h2>
        <p className="mt-2 text-ink/70">Search by name, email or ID code, then tap Check in as people arrive.</p>

        {all.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white px-6 py-16 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-soft text-indigo"><Inbox className="size-5" /></span>
            <h3 className="mt-4 font-semibold">No registrations yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-ink/70">People appear here after they fill in your form.</p>
            <Link href={`/forms/${form.id}/settings`} className="mt-5 inline-flex rounded-full border border-black/[0.08] px-5 py-2.5 text-sm font-semibold hover:border-ink">Go to sharing</Link>
          </div>
        ) : (
          <>
            <div className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-5">
              <p className="flex items-baseline justify-between">
                <span className="font-dela text-3xl">{inCount}<span className="text-lg text-ink/50"> / {all.length}</span></span>
                <span className="text-sm text-ink/60">checked in</span>
              </p>
              <div className="mt-3 h-2 rounded-full bg-black/5" role="progressbar" aria-valuenow={inCount} aria-valuemin={0} aria-valuemax={all.length} aria-label="People checked in">
                <div className="h-2 rounded-full bg-emerald-500 transition-all" style={{ width: `${(inCount / all.length) * 100}%` }} />
              </div>
            </div>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink/50" />
              <input type="search" aria-label="Search people" placeholder="Search name, email or ID" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} py-3.5 pl-11 text-base`} />
            </div>

            <div role="group" aria-label="Filter" className="mt-3 inline-flex rounded-xl bg-black/5 p-1">
              {([["all", "All"], ["waiting", "Not checked in"], ["in", "Checked in"]] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium ${filter === id ? "bg-white shadow-sm" : "text-ink/60 hover:text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>

            <ul className="mt-4 space-y-2">
              {visible.map((r) => (
                <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{(first && answerText(r.answers[first.id])) || "No name"}</p>
                    <p className="truncate text-sm text-ink/60">
                      {(second && answerText(r.answers[second.id])) || "—"} · <span className="font-mono text-xs">{r.id.slice(0, 8).toUpperCase()}</span>
                    </p>
                  </div>
                  {r.checkedInAt ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700"><Check className="size-4" /> {timeOf(r.checkedInAt)}</span>
                      <button type="button" onClick={() => toggle(r)} aria-label="Undo check-in" className="grid size-9 place-items-center rounded-lg text-ink/50 hover:bg-black/5 hover:text-ink"><Undo2 className="size-4" /></button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => toggle(r)} className="shrink-0 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo">Check in</button>
                  )}
                </li>
              ))}
            </ul>
            {visible.length === 0 && <p className="mt-8 text-center text-sm text-ink/60">No one matches.</p>}
          </>
        )}
      </div>
    </div>
  );
}