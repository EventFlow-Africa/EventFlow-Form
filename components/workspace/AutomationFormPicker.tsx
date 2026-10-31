import Link from "next/link";
import type { AutomationFormOption } from "@/lib/workspace-data";

/*
  Choose which form's email sequence to edit. Each form has its own.
  Place at: components/workspace/AutomationFormPicker.tsx
*/

export default function AutomationFormPicker({
  forms,
  selectedId,
}: {
  forms: AutomationFormOption[];
  selectedId: string | null;
}) {
  return (
    <nav aria-label="Choose a form" className="mt-10">
      <p className="text-base font-medium text-[#0b1437]">Choose the form these emails are for</p>
      <p className="mt-1 text-sm text-[#5b6478]">
        Each form has its own emails. Only the people who fill in that form receive them.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {forms.map((f) => {
          const on = f.id === selectedId;
          return (
            <li key={f.id}>
              <Link
                href={`/dashboard/automations?form=${encodeURIComponent(f.id)}`}
                aria-current={on ? "page" : undefined}
                className={`inline-flex max-w-[18rem] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                  on
                    ? "border-[#2a55d4] bg-[#e3ebfb] text-[#14246b]"
                    : "border-[#e3e8f0] bg-white text-[#0b1437] hover:border-[#14246b]"
                }`}
              >
                <span className="truncate">{f.title || "Untitled form"}</span>
                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-xs ${
                    f.active ? "bg-emerald-50 text-emerald-700" : "bg-[#edf1f8] text-[#5b6478]"
                  }`}
                >
                  {f.active ? "On" : "Off"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}