import type { ReactNode } from "react";
import type { PlanId } from "./types";

export const PLAN_LABEL: Record<PlanId, string> = {
  free: "Free", builder: "Builder", creator: "Creator", influencer: "Influencer",
};

// Prices use Inter (Dela has no ₦), so no font-dela here.
// Prices use Inter (Dela has no ₦), so no font-dela here.
export { naira } from "@/lib/plans";
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-dela text-2xl text-[#14246b]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#5b6478]">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-[#e3e8f0] bg-white p-4 shadow-sm ${className}`}>
      {title && <h2 className="mb-3 text-sm font-semibold text-[#0b1437]">{title}</h2>}
      {children}
    </section>
  );
}

const PLAN_STYLE: Record<PlanId, string> = {
  free: "bg-[#f6f8fc] text-[#5b6478]",
  builder: "bg-blue-50 text-[#2a55d4]",
  creator: "bg-indigo-50 text-[#14246b]",
  influencer: "bg-amber-50 text-amber-700",
};

export function PlanBadge({ plan }: { plan: PlanId }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PLAN_STYLE[plan]}`}>{PLAN_LABEL[plan]}</span>
  );
}

export function StatusBadge({ suspended }: { suspended: boolean }) {
  return suspended ? (
    <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-[#dc2626]">Suspended</span>
  ) : (
    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Active</span>
  );
}