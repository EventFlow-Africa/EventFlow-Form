/*
  Building blocks for the workspace Overview page (server-safe, no hooks).
  Place at: components/workspace/OverviewSections.tsx
*/

import Link from "next/link";
import { ArrowRight, FileText, Sparkles, type LucideIcon } from "lucide-react";
import type { RecentForm, WorkspaceOverview } from "@/lib/workspace-data";

const num = (n: number) => n.toLocaleString("en-US");

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

const outlineBtn =
  "inline-flex items-center gap-2 rounded-lg border border-[#e3e8f0] bg-white px-5 py-3 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]";

/* ---------- start with an idea ---------- */

// export function StartWithIdea() {
//   return (
//     <section
//       aria-labelledby="idea-title"
//       className="mt-12 flex flex-wrap items-center justify-between gap-6 border-y border-[#e3e8f0] bg-white py-8"
//     >
//       <div className="flex items-start gap-4">
//         <Sparkles className="mt-1 size-9 shrink-0 text-[#2a55d4]" strokeWidth={1.5} aria-hidden />
//         <div>
//           <h2 id="idea-title" className="text-2xl font-semibold tracking-tight text-[#0b1437]">
//             Start with an idea.
//           </h2>
//           <p className="mt-2 text-base text-[#5b6478]">A registration, a waitlist, a new conversation.</p>
//         </div>
//       </div>
//       <Link href="/dashboard/build" className={outlineBtn}>
//         Build with AI <ArrowRight className="size-4" aria-hidden />
//       </Link>
//     </section>
//   );
// }

/* ---------- stats ---------- */

export function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#e3e8f0] bg-white p-6 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
      <p className="flex items-center gap-2.5 text-base text-[#5b6478]">
        <Icon className="size-[18px]" aria-hidden /> {label}
      </p>
      <p className="mt-4 text-4xl font-semibold tracking-tight text-[#0b1437]">{num(value)}</p>
    </div>
  );
}

/* ---------- recent forms ---------- */

export function RecentForms({ forms }: { forms: RecentForm[] }) {
  return (
    <section aria-labelledby="recent-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="recent-title" className="text-2xl font-semibold tracking-tight text-[#0b1437]">
          Recent forms
        </h2>
        <Link
          href="/dashboard/forms"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#14246b] transition hover:underline"
        >
          View all <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      {forms.length === 0 ? (
        <div className="pb-6 pt-16">
          <FileText className="size-10 text-[#14246b]" strokeWidth={1.5} aria-hidden />
          <h3 className="mt-8 text-xl font-semibold tracking-tight text-[#0b1437]">
            Your first form is waiting to happen.
          </h3>
          <Link
            href="/dashboard/templates"
            className="mt-8 inline-flex items-center gap-2 text-base font-medium text-[#0b1437] transition hover:text-[#2a55d4]"
          >
            Find a starting point <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-[#e3e8f0] border-y border-[#e3e8f0]">
          {forms.map((f) => (
            <li key={f.id}>
              <Link
                href={`/dashboard/forms/${f.id}`}
                className="flex items-center justify-between gap-4 py-4 transition hover:bg-white"
              >
                <div className="min-w-0">
                  <p className="truncate text-base font-medium text-[#0b1437]">{f.title}</p>
                  <p className="mt-1 text-sm text-[#5b6478]">
                    {num(f.responses)} {f.responses === 1 ? "response" : "responses"} · Updated {timeAgo(f.updatedAt)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                    f.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-[#edf1f8] text-[#5b6478]"
                  }`}
                >
                  {f.status === "published" ? "Published" : "Draft"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------- plan usage ---------- */

function UsageBar({ used, limit, label }: { used: number; limit: number; label: string }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const fill = pct >= 100 ? "bg-red-600" : pct >= 80 ? "bg-amber-500" : "bg-[#14246b]";
  return (
    <div>
      <p className="text-base text-[#5b6478]">{label}</p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#dfe4ee]"
      >
        <div className={`h-full rounded-full ${fill}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function PlanPanel({ plan }: { plan: WorkspaceOverview["plan"] }) {
  return (
    <aside aria-labelledby="plan-title" className="lg:border-l lg:border-[#e3e8f0] lg:pl-8">
      <h2 id="plan-title" className="text-2xl font-semibold tracking-tight text-[#0b1437]">
        {plan.name} plan
      </h2>

      <div className="mt-8 space-y-8">
        <UsageBar used={plan.formsUsed} limit={plan.formsLimit} label={`${num(plan.formsUsed)} of ${num(plan.formsLimit)} forms`} />
        <UsageBar
          used={plan.submissionsUsed}
          limit={plan.submissionsLimit}
          label={`${num(plan.submissionsUsed)} of ${num(plan.submissionsLimit)} submissions`}
        />
      </div>

      <p className="mt-8 text-sm text-[#5b6478]">Allowance: month</p>

      <Link href="/dashboard/billing" className={`${outlineBtn} mt-8`}>
        Manage plan <ArrowRight className="size-4" aria-hidden />
      </Link>
    </aside>
  );
}