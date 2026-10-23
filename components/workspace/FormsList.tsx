"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, LayoutGrid, List, MoreHorizontal, Plus, Search } from "lucide-react";
import { deleteForm, duplicateForm } from "@/lib/workspace-client";
import type { FormListItem, FormStatus } from "@/lib/workspace-data";

const num = (n: number) => n.toLocaleString("en-US");
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

type SortKey = "recent" | "oldest" | "responses" | "name";
const SORTS: Record<SortKey, { label: string; fn: (a: FormListItem, b: FormListItem) => number }> = {
  recent: { label: "Recently updated", fn: (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) },
  oldest: { label: "Least recently updated", fn: (a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt) },
  responses: { label: "Most responses", fn: (a, b) => b.responses - a.responses },
  name: { label: "Name (A–Z)", fn: (a, b) => a.title.localeCompare(b.title) },
};

const selectCls =
  "h-[50px] w-full appearance-none rounded-xl border border-[#e3e8f0] bg-white pl-4 pr-10 text-base text-[#0b1437] shadow-sm outline-none transition focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

/* ---------- small pieces ---------- */

function StatusBadge({ status }: { status: FormStatus }) {
  const published = status === "published";
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${
        published ? "bg-emerald-50 text-emerald-700" : "bg-[#edf1f8] text-[#5b6478]"
      }`}
    >
      <span className={`size-1.5 rounded-full ${published ? "bg-emerald-600" : "bg-[#5b6478]"}`} aria-hidden />
      {published ? "Published" : "Draft"}
    </span>
  );
}

type MenuAction = "duplicate" | "copy" | "delete";

function RowMenu({ form, onAction }: { form: FormListItem; onAction: (a: MenuAction, f: FormListItem) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    items()[0]?.focus();

    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const els = items();
        const i = els.indexOf(document.activeElement as HTMLElement);
        const next = e.key === "ArrowDown" ? (i + 1) % els.length : (i - 1 + els.length) % els.length;
        els[next]?.focus();
      } else if (e.key === "Tab") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const itemCls = "block w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#0b1437] transition hover:bg-[#f6f8fc] focus:bg-[#f6f8fc] focus:outline-none";
  const run = (a: MenuAction) => {
    setOpen(false);
    onAction(a, form);
  };

  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${form.title}`}
        onClick={() => setOpen((v) => !v)}
        className="grid size-10 place-items-center rounded-lg text-[#0b1437] transition hover:bg-[#f6f8fc]"
      >
        <MoreHorizontal className="size-5" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 w-48 rounded-xl border border-[#e3e8f0] bg-white p-1.5 shadow-xl"
        >
          <Link role="menuitem" href={`/dashboard/forms/${form.id}`} className={itemCls}>
            Open
          </Link>
          <Link role="menuitem" href={`/dashboard/forms/${form.id}?tab=responses`} className={itemCls}>
            Responses
          </Link>
          <button role="menuitem" type="button" onClick={() => run("duplicate")} className={itemCls}>
            Duplicate
          </button>
          {form.status === "published" && form.publicUrl && (
            <button role="menuitem" type="button" onClick={() => run("copy")} className={itemCls}>
              Copy link
            </button>
          )}
          <button
            role="menuitem"
            type="button"
            onClick={() => run("delete")}
            className={`${itemCls} text-red-600`}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- main ---------- */

export default function FormsList({
  initial,
  responsesLast7Days,
}: {
  initial: FormListItem[];
  responsesLast7Days: number;
}) {
  const [forms, setForms] = useState<FormListItem[]>(initial);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | FormStatus>("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [view, setView] = useState<"list" | "grid">("list");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const stats = [
    { label: "Total forms", value: forms.length },
    { label: "Active forms", value: forms.filter((f) => f.status === "published").length },
    { label: "Total responses", value: forms.reduce((sum, f) => sum + f.responses, 0) },
    { label: "Last 7 days", value: responsesLast7Days },
  ];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return forms
      .filter((f) => (status === "all" || f.status === status) && (!q || `${f.title} ${f.category}`.toLowerCase().includes(q)))
      .sort(SORTS[sort].fn);
  }, [forms, query, status, sort]);

  const onAction = async (action: MenuAction, f: FormListItem) => {
    setMessage(null);
    try {
      if (action === "duplicate") {
        const copy = await duplicateForm(f.id);
        setForms((list) => [copy, ...list]);
        setMessage({ kind: "ok", text: `Duplicated “${f.title}” as a draft.` });
      } else if (action === "copy" && f.publicUrl) {
        await navigator.clipboard.writeText(f.publicUrl);
        setMessage({ kind: "ok", text: "Link copied." });
      } else if (action === "delete") {
        if (!window.confirm(`Delete “${f.title}”? Its responses will be deleted too. This can't be undone.`)) return;
        await deleteForm(f.id);
        setForms((list) => list.filter((x) => x.id !== f.id));
        setMessage({ kind: "ok", text: `Deleted “${f.title}”.` });
      }
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Something went wrong. Please try again." });
    }
  };

  const viewBtn = (on: boolean) =>
    `grid size-10 place-items-center rounded-lg transition ${
      on ? "bg-[#e3ebfb] text-[#14246b]" : "text-[#5b6478] hover:text-[#0b1437]"
    }`;

  return (
    <>
      {/* Stats */}
      <dl className="mt-10 grid overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white shadow-sm sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-[#e3e8f0]">
        {stats.map((s) => (
          <div key={s.label} className="p-6">
            <dt className="text-sm text-[#5b6478]">{s.label}</dt>
            <dd className="mt-2 text-3xl font-semibold tracking-tight text-[#0b1437]">{num(s.value)}</dd>
          </div>
        ))}
      </dl>

      {/* Toolbar */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <label className="relative block w-full min-w-0 flex-1 sm:min-w-[16rem]">
          <span className="sr-only">Search forms</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-[#5b6478]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search forms"
            className="h-[50px] w-full rounded-xl border border-[#e3e8f0] bg-white pl-11 pr-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#8a93a6] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10"
          />
        </label>

        <label className="relative block w-full sm:w-48">
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as "all" | FormStatus)} className={selectCls}>
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#5b6478]" />
        </label>

        <label className="relative block w-full sm:w-56">
          <span className="sr-only">Sort forms</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={selectCls}>
            {(Object.keys(SORTS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORTS[k].label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#5b6478]" />
        </label>

        <div role="group" aria-label="View" className="flex rounded-xl border border-[#e3e8f0] bg-white p-1 shadow-sm">
          <button type="button" aria-pressed={view === "list"} aria-label="List view" onClick={() => setView("list")} className={viewBtn(view === "list")}>
            <List className="size-[18px]" />
          </button>
          <button type="button" aria-pressed={view === "grid"} aria-label="Grid view" onClick={() => setView("grid")} className={viewBtn(view === "grid")}>
            <LayoutGrid className="size-[18px]" />
          </button>
        </div>
      </div>

      <div className="mt-3 min-h-6" aria-live="polite">
        {message && (
          <p className={`text-sm font-medium ${message.kind === "ok" ? "text-emerald-700" : "text-red-600"}`}>
            {message.text}
          </p>
        )}
      </div>

      {/* Empty: no forms at all */}
      {forms.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-[#d9dfeb] bg-white px-6 py-16 text-center">
          <h2 className="text-xl font-semibold tracking-tight text-[#0b1437]">No forms yet</h2>
          <p className="mt-2 text-base text-[#5b6478]">Start from a template or build one from scratch.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/dashboard/forms/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#14246b] px-5 py-3 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
            >
              <Plus className="size-5" aria-hidden /> Create a form
            </Link>
            <Link
              href="/dashboard/templates"
              className="inline-flex items-center rounded-xl border border-[#e3e8f0] bg-white px-5 py-3 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
            >
              Explore templates
            </Link>
          </div>
        </div>
      )}

      {/* Empty: filters hide everything */}
      {forms.length > 0 && visible.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-[#d9dfeb] bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-[#0b1437]">No forms match</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatus("all");
            }}
            className="mt-2 text-sm font-medium text-[#2a55d4] hover:underline"
          >
            Clear search and filters
          </button>
        </div>
      )}

      {/* List view */}
      {visible.length > 0 && view === "list" && (
        <div className="mt-3 rounded-2xl border border-[#e3e8f0] bg-white shadow-sm">
          <div
            aria-hidden
            className="hidden grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_2.5rem] items-center gap-4 rounded-t-2xl border-b border-[#e3e8f0] bg-[#f7f9fd] px-7 py-4 text-sm text-[#5b6478] md:grid"
          >
            <span>Form</span>
            <span>Status</span>
            <span className="text-right">Responses</span>
            <span>Updated</span>
            <span />
          </div>
          <ul className="divide-y divide-[#e3e8f0]">
            {visible.map((f) => (
              <li
                key={f.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-5 py-5 md:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_2.5rem] md:px-7"
              >
                <div className="min-w-0">
                  <Link
                    href={`/dashboard/forms/${f.id}`}
                    className="block truncate text-lg font-medium text-[#0b1437] hover:text-[#2a55d4]"
                  >
                    {f.title}
                  </Link>
                  <p className="mt-0.5 text-sm text-[#5b6478]">{f.category}</p>
                </div>

                <div className="col-start-1 row-start-2 flex flex-wrap items-center gap-x-5 gap-y-2 md:contents">
                  <div className="md:col-auto">
                    <StatusBadge status={f.status} />
                  </div>
                  <p className="text-base text-[#0b1437] md:text-right md:text-lg md:font-medium">
                    {num(f.responses)} <span className="text-sm font-normal text-[#5b6478] md:sr-only">responses</span>
                  </p>
                  <p className="text-base text-[#5b6478]">
                    <span className="md:sr-only">Updated </span>
                    {formatDate(f.updatedAt)}
                  </p>
                </div>

                <div className="col-start-2 row-start-1 md:col-start-5 md:row-start-1">
                  <RowMenu form={f} onAction={onAction} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Grid view */}
      {visible.length > 0 && view === "grid" && (
        <ul className="mt-3 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((f) => (
            <li key={f.id} className="flex flex-col rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/dashboard/forms/${f.id}`}
                    className="block truncate text-lg font-medium text-[#0b1437] hover:text-[#2a55d4]"
                  >
                    {f.title}
                  </Link>
                  <p className="mt-0.5 text-sm text-[#5b6478]">{f.category}</p>
                </div>
                <RowMenu form={f} onAction={onAction} />
              </div>
              <div className="mt-6">
                <StatusBadge status={f.status} />
              </div>
              <dl className="mt-6 flex items-end justify-between border-t border-[#e3e8f0] pt-4 text-sm">
                <div>
                  <dt className="text-[#5b6478]">Responses</dt>
                  <dd className="mt-1 text-xl font-semibold text-[#0b1437]">{num(f.responses)}</dd>
                </div>
                <div className="text-right">
                  <dt className="text-[#5b6478]">Updated</dt>
                  <dd className="mt-1 text-[#0b1437]">{formatDate(f.updatedAt)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}