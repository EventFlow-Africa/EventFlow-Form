"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { Card, PageHeader } from "./ui";
import type { AuditPageData } from "./types";

export default function AuditView({ page }: { page: AuditPageData }) {
  const router = useRouter();
  const [f, setF] = useState(page.filters);

  function query(extra?: { cursor?: string }) {
    const p = new URLSearchParams();
    if (f.actor) p.set("actor", f.actor);
    if (f.action) p.set("action", f.action);
    if (f.from) p.set("from", f.from);
    if (f.to) p.set("to", f.to);
    if (extra?.cursor) p.set("cursor", extra.cursor);
    return p.toString();
  }

  const inputCls = "mt-1 w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2 text-sm outline-none focus:border-[#2a55d4]";
  const label = "text-xs font-medium text-[#5b6478]";

  return (
    <>
      <PageHeader
        title="Audit log"
        subtitle="A permanent record of every admin change. Read-only."
        actions={
          // SWAP LATER: this endpoint is built in the backend phase (GET /api/admin/audit/export).
          <a
            href={`/api/admin/audit/export${query() ? `?${query()}` : ""}`}
            className="flex items-center gap-2 rounded-lg border border-[#e3e8f0] bg-white px-4 py-2 text-sm font-medium hover:bg-[#f6f8fc]"
          >
            <Download size={14} /> Export CSV
          </a>
        }
      />

      <Card>
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          onSubmit={(e) => { e.preventDefault(); const q = query(); router.push(`/admin/audit${q ? `?${q}` : ""}`); }}
        >
          <div>
            <label htmlFor="a-actor" className={label}>Actor email</label>
            <input id="a-actor" value={f.actor} onChange={(e) => setF({ ...f, actor: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label htmlFor="a-action" className={label}>Action</label>
            <select id="a-action" value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} className={inputCls}>
              <option value="">All actions</option>
              <option value="plan.change">Plan change</option>
              <option value="user.suspend">Suspend user</option>
              <option value="user.restore">Restore user</option>
              <option value="user.signout">Force sign-out</option>
              <option value="form.unpublish">Unpublish form</option>
              <option value="form.delete">Delete form</option>
              <option value="admin.invite">Invite admin</option>
              <option value="admin.role">Change admin role</option>
                            <option value="admin.remove">Remove admin</option>
              <option value="admin.status">Enable or disable admin</option>
              <option value="admin.revoke">Revoke invitation</option>
              <option value="admin.accept">Accept invitation</option>
              <option value="settings.update">Platform settings</option>
            </select>
          </div>
          <div>
            <label htmlFor="a-from" className={label}>From</label>
            <input id="a-from" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label htmlFor="a-to" className={label}>To</label>
            <input id="a-to" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} className={inputCls} />
          </div>
          <div className="flex items-end">
            <button type="submit" className="w-full rounded-lg bg-[#14246b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b1437]">
              Apply filters
            </button>
          </div>
        </form>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">Who</th>
                <th className="py-2 pr-3 font-medium">Action</th>
                <th className="py-2 pr-3 font-medium">What happened</th>
                <th className="py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {page.rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-[#f6f8fc]">
                  <td className="whitespace-nowrap py-2.5 pr-3 text-[#5b6478]">{r.at}</td>
                  <td className="py-2.5 pr-3">{r.actorEmail}</td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded bg-[#f6f8fc] px-1.5 py-0.5 font-mono text-xs">{r.action}</span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p>{r.summary}</p>
                    <p className="text-xs text-[#5b6478]">{r.targetType} · {r.targetId}</p>
                  </td>
                  <td className="py-2.5 text-[#5b6478]">{r.reason || "—"}</td>
                </tr>
              ))}
              {page.rows.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-[#5b6478]">No entries match.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {page.nextCursor && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => router.push(`/admin/audit?${query({ cursor: page.nextCursor! })}`)}
              className="rounded-lg border border-[#e3e8f0] px-4 py-2 text-sm font-medium hover:bg-[#f6f8fc]"
            >
              Next 25
            </button>
          </div>
        )}
      </Card>
    </>
  );
}