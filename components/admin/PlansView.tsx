import Link from "next/link";
import { CreditCard } from "lucide-react";
import { Card, PageHeader, PlanBadge, PLAN_LABEL, naira } from "./ui";
import type { PlanId, PlansData } from "./types";

const ORDER: PlanId[] = ["free", "builder", "creator", "influencer"];

export default function PlansView({ data }: { data: PlansData }) {
  return (
    <>
      <PageHeader title="Plans & billing" subtitle="Plans are changed by hand for now. To change one, open the user." />

      <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <CreditCard size={18} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Payments not connected yet</p>
          <p className="mt-0.5">
            Nothing here is charged or renewed automatically. Plan changes are manual and recorded in the audit log.
            When payments are added, they will reuse the same plan-changing function.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ORDER.map((p) => (
          <div key={p} className="rounded-xl border border-[#e3e8f0] bg-white p-4 shadow-sm">
            <PlanBadge plan={p} />
            <p className="mt-3 text-2xl font-bold text-[#14246b]">{data.usersByPlan[p].toLocaleString()}</p>
            <p className="mt-1 text-xs text-[#5b6478]">
              workspaces · {data.prices[p] === 0 ? "free" : `${naira(data.prices[p])}/month`}
            </p>
          </div>
        ))}
      </div>

      <Card title="Manual plan changes" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">User</th>
                <th className="py-2 pr-3 font-medium">Change</th>
                <th className="py-2 pr-3 font-medium">By</th>
                <th className="py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {data.changes.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{c.at}</td>
                  <td className="py-2.5 pr-3">{c.targetEmail}</td>
                  <td className="py-2.5 pr-3">{PLAN_LABEL[c.from]} → <span className="font-medium">{PLAN_LABEL[c.to]}</span></td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{c.actorEmail}</td>
                  <td className="py-2.5 text-[#5b6478]">{c.reason}</td>
                </tr>
              ))}
              {data.changes.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-[#5b6478]">No manual changes yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[#5b6478]">
          Need to change a plan? Find the person in <Link href="/admin/users" className="text-[#2a55d4] hover:underline">Users</Link>.
        </p>
      </Card>
    </>
  );
}