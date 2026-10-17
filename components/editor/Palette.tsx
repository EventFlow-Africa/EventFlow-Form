"use client";

import {
  AlignLeft, AtSign, Calendar, ChevronsUpDown, CircleDot, Hash, Link2, ListChecks, Phone, ToggleLeft, Type,
  type LucideIcon,
} from "lucide-react";
import { FIELD_TYPE_LABELS, type FieldType } from "@/lib/ai-form";
import { useFormEditor } from "./FormProvider";

const GROUPS: { title: string; items: { type: FieldType; icon: LucideIcon }[] }[] = [
  {
    title: "Basic",
    items: [
      { type: "short_text", icon: Type },
      { type: "long_text", icon: AlignLeft },
      { type: "email", icon: AtSign },
      { type: "phone", icon: Phone },
      { type: "number", icon: Hash },
      { type: "url", icon: Link2 },
    ],
  },
  {
    title: "Choice",
    items: [
      { type: "single_choice", icon: CircleDot },
      { type: "multiple_choice", icon: ListChecks },
      { type: "dropdown", icon: ChevronsUpDown },
      { type: "yes_no", icon: ToggleLeft },
    ],
  },
  { title: "Other", items: [{ type: "date", icon: Calendar }] },
];

export function Palette() {
  const { addField } = useFormEditor();
  return (
    <div aria-label="Add a field" role="group" className="flex gap-2 overflow-x-auto lg:block">
      {GROUPS.map((g) => (
        <div key={g.title} className="flex gap-2 lg:mb-6 lg:block">
          <p className="mb-2 hidden px-2 text-xs font-semibold text-ink/50 lg:block">{g.title}</p>
          <div className="flex gap-2 lg:block lg:space-y-1">
            {g.items.map(({ type, icon: Icon }) => (
              <button
                key={type}
                type="button"
                onClick={() => addField(type)}
                className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-sm font-medium transition hover:border-indigo hover:text-indigo lg:w-full lg:border-transparent lg:bg-transparent lg:hover:bg-white"
              >
                <Icon className="size-4 shrink-0 text-ink/60" aria-hidden />
                {FIELD_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}