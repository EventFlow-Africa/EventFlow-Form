import Link from "next/link";
import { AlertTriangle, FileText, Mail, MessageSquare, Users, Wallet } from "lucide-react";
import StatCard from "./StatCard";
import BarChart from "./BarChart";
import { Card, PageHeader, PlanBadge, PLAN_LABEL, naira } from "./ui";
import type { OverviewData, PlanId } from "./types";

const PLAN_ORDER: PlanId[] = ["free", "builder", "creator", "influencer"];

export default function OverviewView({ data }: { data: OverviewData }) {
  const { attention: a } = data;
  const needsAttention = a.failedEmails + a.flaggedForms + a.suspendedUsers > 0;

  return (
    <>
      <PageHeader title="Overview" subtitle="How the platform is doing right now." />

      {needsAttention && (
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="flex items-center gap-2 font-semibold"><AlertTriangle size={16} /> Needs attention</span>
          {a.failedEmails > 0 && <Link href="/admin/system" className="underline">{a.failedEmails} failed emails</Link>}
          {a.flaggedForms > 0 && <Link href="/admin/forms" className="underline">{a.flaggedForms} forms flagged</Link>}
          {a.suspendedUsers > 0 && <Link href="/admin/users?status=suspended" className="underline">{a.suspendedUsers} suspended users</Link>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Total users" value={data.totalUsers.toLocaleString()} />
        <StatCard icon={Users} label="New users" value={`${data.newUsers7} / ${data.newUsers30}`} hint="Last 7 / 30 days" />
        <StatCard icon={FileText} label="Forms" value={data.totalForms.toLocaleString()} hint={`${data.publishedForms.toLocaleString()} published`} />
        <StatCard icon={MessageSquare} label="Responses this month" value={data.responsesThisMonth.toLocaleString()} />
        <StatCard icon={Wallet} label="Revenue this month" value={naira(data.revenueThisMonth)} hint="Money received through Paystack" />
        <StatCard icon={Wallet} label="Monthly forecast" value={naira(data.estimatedRevenue)} hint="What current paying customers add up to" />
        <StatCard icon={MessageSquare} label="AI messages today" value={data.aiMessagesToday.toLocaleString()} />
        <StatCard icon={Mail} label="Emails (7 days)" value={`${data.emailsSent7} sent`} hint={`${data.emailsFailed7} failed · ${data.emailsQueued} queued`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card title="Signups per day (last 30 days)" className="lg:col-span-2">
          <BarChart data={data.signupsPerDay} />
        </Card>
        <Card title="Workspaces by plan">
          <ul className="space-y-2.5 text-sm">
            {PLAN_ORDER.map((p) => (
              <li key={p} className="flex items-center justify-between">
                <span>{PLAN_LABEL[p]}</span>
                <span className="font-semibold">{data.workspacesByPlan[p].toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Latest signups">
          <ul className="divide-y divide-[#e3e8f0]">
            {data.latestSignups.map((u) => (
              <li key={u.uid} className="flex items-center justify-between gap-3 py-2.5">
                <Link href={`/admin/users/${u.uid}`} className="min-w-0">
                  <p className="truncate text-sm font-medium hover:underline">{u.name || u.email}</p>
                  <p className="truncate text-xs text-[#5b6478]">{u.email} · {u.joined}</p>
                </Link>
                <PlanBadge plan={u.plan} />
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Latest published forms">
          <ul className="divide-y divide-[#e3e8f0]">
            {data.latestForms.map((f) => (
              <li key={f.id} className="py-2.5">
                <p className="truncate text-sm font-medium">{f.title}</p>
                <p className="truncate text-xs text-[#5b6478]">{f.ownerEmail} · {f.publishedAt}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}