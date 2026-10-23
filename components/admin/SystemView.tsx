"use client";

import { useState } from "react";
import { Clock, Inbox, MailX, Timer } from "lucide-react";
import StatCard from "./StatCard";
import { Card, PageHeader } from "./ui";
import type { SystemData } from "./types";

export default function SystemView({ data }: { data: SystemData }) {
  const [status, setStatus] = useState<"" | "sent" | "failed">("");
  const log = status ? data.emailLog.filter((r) => r.status === status) : data.emailLog;
  const cronMissing = data.cron.lastRunAt === null;

  return (
    <>
      <PageHeader title="System" subtitle="Email, AI usage and the scheduled job." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Inbox} label="Email queue" value={data.queue.size} hint={data.queue.oldestDue ? `Oldest due ${data.queue.oldestDue}` : "Nothing waiting"} />
        <StatCard icon={MailX} label="Suppressed addresses" value={data.suppressions} />
        <StatCard
          icon={Timer} label="Scheduled job"
          value={cronMissing ? "No run yet" : `Ran ${data.cron.lastRunAt}`}
          hint={cronMissing ? "Check CRON_SECRET and the schedule" : `${data.cron.sent} sent, ${data.cron.failed} failed`}
          tone={cronMissing ? "danger" : data.cron.failed > 0 ? "warning" : "default"}
        />
        <StatCard icon={Clock} label="AI daily limit" value={data.aiDailyLimit} hint="Messages per user per day" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card title="Email log (last 50)" className="lg:col-span-2">
          <div className="mb-3 flex gap-2">
            {(["", "sent", "failed"] as const).map((s) => (
              <button
                key={s || "all"} onClick={() => setStatus(s)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${status === s ? "bg-[#14246b] text-white" : "bg-[#f6f8fc] text-[#5b6478] hover:bg-[#e3e8f0]"}`}
              >
                {s === "" ? "All" : s === "sent" ? "Sent" : "Failed"}
              </button>
            ))}
          </div>
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="sticky top-0 bg-white text-xs uppercase tracking-wide text-[#5b6478]">
                <tr>
                  <th className="py-2 pr-3 font-medium">When</th>
                  <th className="py-2 pr-3 font-medium">To</th>
                  <th className="py-2 pr-3 font-medium">Kind</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8f0]">
                {log.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 text-[#5b6478]">{r.at}</td>
                    <td className="py-2 pr-3">
                      <p>{r.to}</p>
                      <p className="text-xs text-[#5b6478]">{r.subject}</p>
                    </td>
                    <td className="py-2 pr-3 text-[#5b6478]">{r.kind}</td>
                    <td className="py-2">
                      {r.status === "sent" ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Sent</span>
                      ) : (
                        <span title={r.error} className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-[#dc2626]">
                          Failed{r.error ? `: ${r.error}` : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {log.length === 0 && (
                  <tr><td colSpan={4} className="py-10 text-center text-[#5b6478]">Nothing to show.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="AI usage today (top 10)">
          <ol className="space-y-2.5 text-sm">
            {data.aiTop.map((u, i) => (
              <li key={u.email} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate"><span className="mr-2 text-[#5b6478]">{i + 1}.</span>{u.email}</span>
                <span className={`font-semibold ${u.messages >= data.aiDailyLimit ? "text-[#dc2626]" : ""}`}>{u.messages}</span>
              </li>
            ))}
            {data.aiTop.length === 0 && <li className="text-[#5b6478]">No AI usage today.</li>}
          </ol>
        </Card>
      </div>
    </>
  );
}