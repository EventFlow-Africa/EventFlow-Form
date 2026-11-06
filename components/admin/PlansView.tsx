import Link from "next/link";
import { Card, PageHeader, PlanBadge, PLAN_LABEL, naira } from "./ui";
import type { PlanId, PlansData } from "./types";

const ORDER: PlanId[] = ["free", "builder", "creator", "influencer"];

const PAY_STYLE: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-700",
  failed: "bg-red-50 text-red-700",
  mismatch: "bg-red-50 text-red-700",
};

const th = "py-2 pr-3 font-medium";

export default function PlansView({ data }: { data: PlansData }) {
  return (
    <>
      <PageHeader
        title="Plans & billing"
        subtitle="Money received through Paystack, who is on which plan, and when each plan ends."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Revenue this month", naira(data.revenueThisMonth)],
          ["Payments this month", data.paymentsThisMonth.toLocaleString()],
          ["Revenue all time", naira(data.revenueAllTime)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-[#e3e8f0] bg-white p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-[#5b6478]">{label}</p>
            <p className="mt-2 text-2xl font-bold text-[#14246b]">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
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
      <p className="mt-2 text-xs text-[#5b6478]">Plans that have ended are counted as Free here.</p>

      <Card title="Subscribers" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className={th}>Person</th>
                <th className={th}>Plan</th>
                <th className={th}>Ends</th>
                <th className={th}>Next</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {data.subscribers.map((s) => (
                <tr key={s.uid}>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium">{s.name || s.email}</p>
                    {s.name && <p className="text-xs text-[#5b6478]">{s.email}</p>}
                  </td>
                  <td className="py-2.5 pr-3">
                    <PlanBadge plan={s.plan} />
                    {s.billing && <span className="ml-2 text-xs text-[#5b6478]">{s.billing}</span>}
                  </td>
                  <td className="py-2.5 pr-3">
                    {s.endsOn ? (
                      <span className={s.ended ? "font-semibold text-red-600" : "text-[#5b6478]"}>
                        {s.endsOn}
                        {s.ended && " (ended)"}
                      </span>
                    ) : (
                      <span className="text-[#5b6478]">Never ends</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{s.scheduledTo ? `Switches to ${PLAN_LABEL[s.scheduledTo]}` : "—"}</td>
                  <td className="py-2.5 text-right">
                    <Link href={`/admin/users/${s.uid}`} className="text-[#2a55d4] hover:underline">Change plan</Link>
                  </td>
                </tr>
              ))}
              {data.subscribers.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-[#5b6478]">No paid subscribers yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Payments" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className={th}>Date</th>
                <th className={th}>Person</th>
                <th className={th}>Plan</th>
                <th className={th}>Amount</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {data.payments.map((p) => (
                <tr key={p.reference}>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{p.date}</td>
                  <td className="py-2.5 pr-3">{p.email}</td>
                  <td className="py-2.5 pr-3">
                    {PLAN_LABEL[p.plan]} <span className="text-xs text-[#5b6478]">· {p.billing}</span>
                  </td>
                  <td className="py-2.5 pr-3">
                    {naira(p.amount)}
                    {p.discountPercent > 0 && <span className="ml-1 text-xs text-[#5b6478]">({p.discountPercent}% off)</span>}
                  </td>
                  <td className="py-2.5">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${PAY_STYLE[p.status] ?? "bg-[#f6f8fc] text-[#5b6478]"}`}>
                      {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                    </span>
                  </td>
                </tr>
              ))}
              {data.payments.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-[#5b6478]">No payments yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[#5b6478]">The last 50 payments. Only payments marked Paid count towards revenue.</p>
      </Card>

      <Card title="Manual plan changes" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#e3e8f0] text-xs uppercase tracking-wide text-[#5b6478]">
              <tr>
                <th className={th}>When</th>
                <th className={th}>User</th>
                <th className={th}>Change</th>
                <th className={th}>Ends</th>
                <th className={th}>By</th>
                <th className="py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8f0]">
              {data.changes.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{c.at}</td>
                  <td className="py-2.5 pr-3">{c.targetEmail}</td>
                  <td className="py-2.5 pr-3">{PLAN_LABEL[c.from]} → <span className="font-medium">{PLAN_LABEL[c.to]}</span></td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{c.to === "free" ? "—" : c.endsOn || "No end date"}</td>
                  <td className="py-2.5 pr-3 text-[#5b6478]">{c.actorEmail}</td>
                  <td className="py-2.5 text-[#5b6478]">{c.reason}</td>
                </tr>
              ))}
              {data.changes.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-[#5b6478]">No manual changes yet.</td></tr>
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