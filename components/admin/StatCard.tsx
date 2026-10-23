import type { LucideIcon } from "lucide-react";

type Props = {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "warning" | "danger";
};

export default function StatCard({ label, value, hint, icon: Icon, tone = "default" }: Props) {
  const valueColor =
    tone === "danger" ? "text-[#dc2626]" : tone === "warning" ? "text-amber-600" : "text-[#14246b]";

  return (
    <div className="rounded-xl border border-[#e3e8f0] bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-[#5b6478]">{label}</p>
        {Icon && <Icon size={16} className="text-[#2a55d4]" />}
      </div>
      <p className={`mt-2 font-sans text-2xl font-bold ${valueColor}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-[#5b6478]">{hint}</p>}
    </div>
  );
}