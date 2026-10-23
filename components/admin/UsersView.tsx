"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Card, PageHeader, PlanBadge, StatusBadge } from "./ui";
import type { UsersPage } from "./types";

export default function UsersView({ page }: { page: UsersPage }) {
  const router = useRouter();
  const [q, setQ] = useState(page.filters.q);

  function go(next: Partial<UsersPage["filters"]> & { cursor?: string }) {
    const f = { ...page.filters, ...next };
    const params = new URLSearchParams();
    if (f.q) params.set("q", f.q);
    if (f.plan) params.set("plan", f.plan);
    if (f.status) params.set("status", f.status);
    if (next.cursor) params.set("cursor", next.cursor);
    router.push(`/admin/users${params.size ? `?${params}` : ""}`);
  }

  // HOOK: swap these native selects for your Listbox once I've seen it.
  const selectCls = "rounded-lg border border-[#e3e8f0] bg-white px-3 py-2 text-sm outline-none focus:border-[#2a55d4]";

  return (
    <>
      <PageHeader title="Users" subtitle="Search by email (start of the address or the full address)." />

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <form
            className="relative min-w-[220px] flex-1"
            onSubmit={(e) => { e.preventDefault(); go({ q: q.trim().toLowerCase() }); }}
          >
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5b6478]" />
            <input
              value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email…" aria-label="Search email"
              className="w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2a55d4]"
            />
          </form>
          <select aria-label="Plan" className={selectCls} value={page.filters.plan} onChange={(e) => go({ plan: e.target.value })}>
            <option value="">All plans</option>
            <option value="free">Free</option>
            <option value="builder">Builder</option>
            <option value="creator">Creator</option>
            <option value="influencer">Influencer</option>
          </select>
          <select aria-label="Status" className={selectCls} value={page.filters.status} onChange={(e) => go({ status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className="py-2 pr-3 font-medium">Name</th>
                <th className="py-2 pr-3 font-medium">Email</th>
                <th className="py-2 pr-3 font-medium">Plan</th>
                <th className="py-2 pr-3 font-medium">Forms</th>
                <th className="py-2 pr-3 font-medium">Joined</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {page.rows.map((u) => (
                <tr key={u.uid} className="hover:bg-[#f6f8fc]">
                  <td className="py-2.5 pr-3">
                    <Link href={`/admin/users/${u.uid}`} className="font-medium text-[#14246b] hover:underline">{u.name || "—"}</Link>
                  </td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{u.email}</td>
                  <td className="py-2.5 pr-3"><PlanBadge plan={u.plan} /></td>
                  <td className="py-2.5 pr-3">{u.forms}</td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{u.joined}</td>
                  <td className="py-2.5"><StatusBadge suspended={u.suspended} /></td>
                </tr>
              ))}
              {page.rows.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-[#5b6478]">No users found.</td></tr>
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
    </>
  );
}