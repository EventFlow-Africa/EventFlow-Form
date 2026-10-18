"use client";

/*
  Search, filter, table and CSV export for contacts.
  Place at: components/workspace/ContactsView.tsx
*/

import { useMemo, useState } from "react";
import { ChevronDown, Download, Search, Users } from "lucide-react";
import type { Contact } from "@/lib/workspace-data";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Quote a CSV cell, and stop spreadsheet apps from running cells that start with = + - @ */
function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportCsv(rows: Contact[]) {
  const header = ["Name", "Email", "Phone", "Source form", "Received"];
  const lines = rows.map((c) =>
    [c.name, c.email, c.phone ?? "", c.formTitle, new Date(c.receivedAt).toISOString()].map(csvCell).join(","),
  );
  const csv = "\uFEFF" + [header.map(csvCell).join(","), ...lines].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `contacts-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function ContactsView({ contacts }: { contacts: Contact[] }) {
  const [query, setQuery] = useState("");
  const [formId, setFormId] = useState("all");

  const forms = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of contacts) if (!seen.has(c.formId)) seen.set(c.formId, c.formTitle);
    return [...seen].map(([id, title]) => ({ id, title }));
  }, [contacts]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter(
      (c) =>
        (formId === "all" || c.formId === formId) &&
        (!q || `${c.name} ${c.email} ${c.formTitle}`.toLowerCase().includes(q)),
    );
  }, [contacts, query, formId]);

  const empty = contacts.length === 0;

  return (
    <>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="relative block w-full sm:w-[27.5rem]">
          <span className="sr-only">Search contacts</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-[#5b6478]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search names, emails or source forms"
            className="h-[50px] w-full rounded-xl border border-[#e3e8f0] bg-white pl-11 pr-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#8a93a6] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10"
          />
        </label>

        <label className="relative block w-full sm:w-72">
          <span className="sr-only">Filter by form</span>
          <select
            value={formId}
            onChange={(e) => setFormId(e.target.value)}
            className="h-[50px] w-full appearance-none rounded-xl border border-[#e3e8f0] bg-white pl-4 pr-10 text-base text-[#0b1437] shadow-sm outline-none transition focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10"
          >
            <option value="all">All responses</option>
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#5b6478]" />
        </label>

        <button
          type="button"
          disabled={visible.length === 0}
          onClick={() => exportCsv(visible)}
          className="inline-flex h-[50px] items-center gap-2.5 rounded-xl border border-[#e3e8f0] bg-white px-6 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:cursor-not-allowed disabled:text-[#9aa3b5] disabled:hover:border-[#e3e8f0]"
        >
          <Download className="size-[18px]" aria-hidden /> Export contacts
        </button>
      </div>

      <p className="sr-only" aria-live="polite">
        {visible.length} {visible.length === 1 ? "contact" : "contacts"} shown
      </p>

      {/* Empty: no contacts at all */}
      {empty && (
        <div className="px-4 pb-10 pt-24 text-center">
          <Users className="mx-auto size-12 text-[#0b1437]" strokeWidth={1.5} aria-hidden />
          <h2 className="mt-6 text-2xl font-semibold tracking-tight text-[#0b1437]">
            Your community starts with a response.
          </h2>
          <p className="mt-3 text-base text-[#5b6478]">Contact details will appear as people fill out your forms.</p>
        </div>
      )}

      {/* Empty: filters hide everything */}
      {!empty && visible.length === 0 && (
        <div className="px-4 pb-10 pt-20 text-center">
          <h2 className="text-xl font-semibold tracking-tight text-[#0b1437]">No contacts match</h2>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFormId("all");
            }}
            className="mt-3 text-sm font-medium text-[#2a55d4] hover:underline"
          >
            Clear search and filter
          </button>
        </div>
      )}

      {/* Table */}
      {visible.length > 0 && (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-[#e3e8f0] bg-white">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="border-b border-[#e3e8f0] text-xs font-semibold uppercase tracking-wider text-[#5b6478]">
                <th scope="col" className="px-5 py-4">Name</th>
                <th scope="col" className="px-5 py-4">Email</th>
                <th scope="col" className="px-5 py-4">Phone</th>
                <th scope="col" className="px-5 py-4">Source form</th>
                <th scope="col" className="px-5 py-4">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {visible.map((c) => (
                <tr key={c.id} className="transition hover:bg-[#f7f9fd]">
                  <th scope="row" className="px-5 py-4 font-medium text-[#0b1437]">
                    {c.name}
                  </th>
                  <td className="px-5 py-4">
                    <a href={`mailto:${c.email}`} className="text-[#14246b] hover:underline">
                      {c.email}
                    </a>
                  </td>
                  <td className="px-5 py-4 text-[#5b6478]">{c.phone || "—"}</td>
                  <td className="px-5 py-4 text-[#0b1437]">{c.formTitle}</td>
                  <td className="px-5 py-4 text-[#5b6478]">
                    <time dateTime={c.receivedAt}>{formatDate(c.receivedAt)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}