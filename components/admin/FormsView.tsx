"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Search } from "lucide-react";
import ConfirmDialog from "./ConfirmDialog";
import { Card, PageHeader } from "./ui";
import type { FormRow, FormsPageData } from "./types";

// ASSUMPTION: the public form URL is /f/{slug}. I haven't seen your routes, so confirm and change here.
const PUBLIC_FORM_PATH = "/f/";

type Actions = {
  unpublish: (id: string, reason: string) => Promise<void>;
  remove: (id: string, reason: string) => Promise<void>;
};

type Dialog = { kind: "unpublish" | "delete"; form: FormRow } | null;

export default function FormsView({
  page, isSuperAdmin, actions,
}: { page: FormsPageData; isSuperAdmin: boolean; actions: Actions }) {
  const router = useRouter();
  const [q, setQ] = useState(page.filters.q);
  const [dialog, setDialog] = useState<Dialog>(null);

  function go(next: Partial<FormsPageData["filters"]> & { cursor?: string }) {
    const f = { ...page.filters, ...next };
    const params = new URLSearchParams();
    if (f.q) params.set("q", f.q);
    if (f.status) params.set("status", f.status);
    if (next.cursor) params.set("cursor", next.cursor);
    router.push(`/admin/forms${params.size ? `?${params}` : ""}`);
  }

  const selectCls = "rounded-lg border border-[#e3e8f0] bg-white px-3 py-2 text-sm outline-none focus:border-[#2a55d4]";
  const linkBtn = "rounded-md px-2 py-1 text-xs font-medium hover:bg-[#f6f8fc]";

  return (
    <>
      <PageHeader title="Forms" subtitle="All forms across workspaces. Counts only, never response contents." />

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <form
            className="relative min-w-[220px] flex-1"
            onSubmit={(e) => { e.preventDefault(); go({ q: q.trim().toLowerCase() }); }}
          >
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5b6478]" />
            <input
              value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title or slug…" aria-label="Search forms"
              className="w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2a55d4]"
            />
          </form>
          <select aria-label="Status" className={selectCls} value={page.filters.status} onChange={(e) => go({ status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className="py-2 pr-3 font-medium">Title</th>
                <th className="py-2 pr-3 font-medium">Owner</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Responses</th>
                <th className="py-2 pr-3 font-medium">Created</th>
                <th className="py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {page.rows.map((f) => (
                <tr key={f.id} className="hover:bg-[#f6f8fc]">
                  <td className="py-2.5 pr-3">
                    <p className="font-medium">{f.title}</p>
                    <p className="text-xs text-[#5b6478]">{f.slug}</p>
                  </td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{f.ownerEmail}</td>
                  <td className="py-2.5 pr-3">
                    {f.status === "published" ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Published</span>
                    ) : (
                      <span className="rounded-full bg-[#f6f8fc] px-2 py-0.5 text-xs font-medium text-[#5b6478]">Draft</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">{f.responses.toLocaleString()}</td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{f.created}</td>
                  <td className="py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      {f.status === "published" && (
                        <a
                          href={`${PUBLIC_FORM_PATH}${f.slug}`} target="_blank" rel="noopener noreferrer"
                          aria-label={`Open ${f.title}`} className={`${linkBtn} text-[#2a55d4]`}
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                      {f.status === "published" && (
                        <button className={`${linkBtn} text-[#0b1437]`} onClick={() => setDialog({ kind: "unpublish", form: f })}>
                          Unpublish
                        </button>
                      )}
                      {isSuperAdmin && (
                        <button className={`${linkBtn} text-[#dc2626]`} onClick={() => setDialog({ kind: "delete", form: f })}>
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {page.rows.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-[#5b6478]">No forms found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {page.nextCursor && (
          <div className="mt-4 flex justify-end">
            <button onClick={() => go({ cursor: page.nextCursor! })} className="rounded-lg border border-[#e3e8f0] px-4 py-2 text-sm font-medium hover:bg-[#f6f8fc]">
              Next 25
            </button>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={dialog?.kind === "unpublish"} onClose={() => setDialog(null)} confirmLabel="Unpublish"
        title={`Unpublish "${dialog?.form.title ?? ""}"?`}
        description="The form goes back to draft and its public link stops working. The owner keeps all data."
        onConfirm={(reason) => actions.unpublish(dialog!.form.id, reason)}
      />
      <ConfirmDialog
        open={dialog?.kind === "delete"} onClose={() => setDialog(null)} danger confirmWord="DELETE" confirmLabel="Delete forever"
        title={`Delete "${dialog?.form.title ?? ""}"?`}
        description="This permanently deletes the form and all its responses. It cannot be undone."
        onConfirm={(reason) => actions.remove(dialog!.form.id, reason)}
      />
    </>
  );
}