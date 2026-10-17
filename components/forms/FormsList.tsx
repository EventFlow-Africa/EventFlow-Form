"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, LayoutGrid, LayoutTemplate, List, Plus, Search, Sparkles } from "lucide-react";
import { deleteForm, duplicateForm, listAllSummaries } from "@/lib/form-store";
import { MOCK_FORMS, formatDate, type FormStatus, type FormSummary } from "@/lib/forms";
import { StatusBadge } from "./StatusBadge";
import { RowMenu } from "./RowMenu";

type StatusFilter = "all" | FormStatus;
type Sort = "updated" | "name" | "responses";

const selectClass =
  "w-full appearance-none rounded-xl border border-black/[0.08] bg-white py-2.5 pl-4 pr-9 text-sm outline-none focus:border-indigo focus:ring-4 focus:ring-indigo/10";

export function FormsList() {
  const [forms, setForms] = useState<FormSummary[]>(MOCK_FORMS);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<Sort>("updated");
  const [view, setView] = useState<"grid" | "list">("grid");

  // Show forms saved in this browser alongside the sample data.
  useEffect(() => {
    setForms(listAllSummaries());
  }, []);

  const stats = useMemo(
    () => ({
      total: forms.length,
      active: forms.filter((f) => f.status === "published").length,
      responses: forms.reduce((n, f) => n + f.responses, 0),
      last7: forms.reduce((n, f) => n + f.responsesLast7, 0),
    }),
    [forms],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return forms
      .filter((f) => (status === "all" ? true : f.status === status))
      .filter((f) => !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name)
          : sort === "responses"
            ? b.responses - a.responses
            : b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [forms, query, status, sort]);

  const duplicate = (id: string) => {
    if (duplicateForm(id)) setForms(listAllSummaries());
  };

  const remove = (id: string) => {
    deleteForm(id);
    setForms((all) => all.filter((f) => f.id !== id));
  };

  const clearFilters = () => {
    setQuery("");
    setStatus("all");
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-dela text-3xl">Forms</h1>
          <p className="mt-2 max-w-md text-ink/70">
            Create forms, collect responses, and turn submissions into your next opportunity.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/templates"
            className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-sm font-semibold transition hover:border-ink"
          >
            <LayoutTemplate className="size-4" /> Explore templates
          </Link>
          <Link
            href="/forms/new"
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo"
          >
            <Plus className="size-4" /> Create a form
          </Link>
        </div>
      </div>

      {/* Stats */}
      <dl className="mt-8 grid grid-cols-2 divide-black/[0.08] overflow-hidden rounded-2xl border border-black/[0.08] bg-white lg:grid-cols-4 lg:divide-x">
        {[
          ["Total forms", stats.total],
          ["Active forms", stats.active],
          ["Total responses", stats.responses],
          ["Last 7 days", stats.last7],
        ].map(([label, value], i) => (
          <div key={label} className={`p-5 ${i % 2 === 1 ? "border-l border-black/[0.08] lg:border-l-0" : ""} ${i > 1 ? "border-t border-black/[0.08] lg:border-t-0" : ""}`}>
            <dt className="text-sm text-ink/60">{label}</dt>
            <dd className="font-dela mt-1 text-2xl">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Toolbar */}
      <div className="mt-8 flex flex-wrap gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink/50" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search forms"
            aria-label="Search forms"
            className="w-full rounded-xl border border-black/[0.08] bg-white py-2.5 pl-11 pr-4 text-sm outline-none placeholder:text-ink/40 focus:border-indigo focus:ring-4 focus:ring-indigo/10"
          />
        </div>
        <div className="relative w-40">
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className={selectClass}>
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink/50" />
        </div>
        <div className="relative w-48">
          <select aria-label="Sort forms" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={selectClass}>
            <option value="updated">Recently updated</option>
            <option value="name">Name (A to Z)</option>
            <option value="responses">Most responses</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink/50" />
        </div>
        <div className="flex rounded-xl border border-black/[0.08] bg-white p-1" role="group" aria-label="View">
          {([["list", List, "List view"], ["grid", LayoutGrid, "Grid view"]] as const).map(([v, Icon, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              aria-label={label}
              className={`grid size-9 place-items-center rounded-lg ${view === v ? "bg-indigo-soft text-indigo" : "text-ink/60 hover:text-ink"}`}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {forms.length === 0 ? (
        <EmptyState
          title="No forms yet"
          body="Describe the form you need and we'll build it for you."
          action={
            <Link href="/forms/new/ai" className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo">
              <Sparkles className="size-4" /> Build with AI
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No forms match"
          body="Try a different search or clear your filters."
          action={
            <button type="button" onClick={clearFilters} className="mt-6 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-sm font-semibold hover:border-ink">
              Clear filters
            </button>
          }
        />
      ) : view === "grid" ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((f) => (
            <li key={f.id} className="relative rounded-2xl border border-black/[0.08] bg-white p-5 transition hover:border-ink/30 hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <StatusBadge status={f.status} />
                <RowMenu form={f} onDuplicate={duplicate} onDelete={remove} />
              </div>
              <h2 className="mt-4 text-lg font-semibold leading-snug">
                <Link href={`/forms/${f.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
                  {f.name}
                </Link>
              </h2>
              <p className="mt-1 text-sm text-ink/60">{f.category}</p>
              <div className="mt-6 flex items-end justify-between">
                <p>
                  <span className="font-dela text-2xl">{f.responses}</span>{" "}
                  <span className="text-sm text-ink/60">{f.responses === 1 ? "response" : "responses"}</span>
                </p>
                <p className="text-xs text-ink/60">Updated {formatDate(f.updatedAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-black/[0.08] bg-white">
          <div className="min-w-[40rem]">
            <div className="grid grid-cols-[2fr_1fr_0.8fr_1fr_2.5rem] gap-4 border-b border-black/[0.08] px-5 py-3 text-sm text-ink/60">
              <span>Form</span><span>Status</span><span className="text-right">Responses</span><span>Updated</span><span />
            </div>
            <ul className="divide-y divide-black/[0.08]">
              {visible.map((f) => (
                <li key={f.id} className="relative grid grid-cols-[2fr_1fr_0.8fr_1fr_2.5rem] items-center gap-4 px-5 py-4 hover:bg-mist">
                  <div className="min-w-0">
                    <Link href={`/forms/${f.id}`} className="block truncate font-semibold after:absolute after:inset-0">
                      {f.name}
                    </Link>
                    <p className="truncate text-sm text-ink/60">{f.category}</p>
                  </div>
                  <div><StatusBadge status={f.status} /></div>
                  <p className="text-right font-semibold">{f.responses}</p>
                  <p className="text-sm text-ink/60">{formatDate(f.updatedAt)}</p>
                  <RowMenu form={f} onDuplicate={duplicate} onDelete={remove} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

function EmptyState({ title, body, action }: { title: string; body: string; action: React.ReactNode }) {
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-black/15 bg-white px-6 py-16 text-center">
      <h2 className="font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink/70">{body}</p>
      {action}
    </div>
  );
}