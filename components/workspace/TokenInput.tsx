"use client";

/*
  A text box with click-to-insert buttons ("First name", "Last name", ...).
  The chosen item goes in wherever the cursor is.
  Place at: components/workspace/TokenInput.tsx
*/

import { useRef } from "react";
import { Plus } from "lucide-react";
import type { Token } from "@/lib/email-tokens";

const inputCls =
  "h-[50px] w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#9aa3b5] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";
const areaCls =
  "min-h-[7rem] w-full resize-y rounded-xl border border-[#e3e8f0] bg-white px-4 py-3 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#9aa3b5] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

export default function TokenInput({
  id,
  label,
  value,
  onChange,
  tokens,
  multiline = false,
  invalid,
  describedBy,
}: {
  id: string;
  /** Leave out when the parent already shows a label */
  label?: string;
  value: string;
  onChange: (value: string) => void;
  tokens: Token[];
  multiline?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const el = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const sel = useRef<{ start: number; end: number } | null>(null);

  const remember = (t: HTMLInputElement | HTMLTextAreaElement) => {
    sel.current = { start: t.selectionStart ?? t.value.length, end: t.selectionEnd ?? t.value.length };
  };

  const insert = (key: string) => {
    const tag = `{{${key}}}`;
    const at = sel.current ?? { start: value.length, end: value.length };
    onChange(value.slice(0, at.start) + tag + value.slice(at.end));
    const pos = at.start + tag.length;
    sel.current = { start: pos, end: pos };
    requestAnimationFrame(() => {
      el.current?.focus();
      el.current?.setSelectionRange(pos, pos);
    });
  };

  const common = {
    id,
    value,
    "aria-invalid": invalid,
    "aria-describedby": describedBy,
    onSelect: (e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => remember(e.currentTarget),
  };

  return (
    <div>
      {label && (
        <label htmlFor={id} className="mb-2 block text-base font-medium text-[#0b1437]">
          {label}
        </label>
      )}
      {multiline ? (
        <textarea
          {...common}
          ref={(t) => {
            el.current = t;
          }}
          onChange={(e) => onChange(e.target.value)}
          className={areaCls}
        />
      ) : (
        <input
          {...common}
          ref={(t) => {
            el.current = t;
          }}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-2" role="group" aria-label="Add personal details">
        <span className="text-xs text-[#5b6478]">Add:</span>
        {tokens.map((t) => (
          <button
            key={t.key}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(t.key)}
            className="inline-flex items-center gap-1 rounded-full border border-[#c9d6f5] bg-[#eaf0fd] px-2.5 py-1 text-xs font-medium text-[#14246b] transition hover:border-[#14246b]"
          >
            <Plus className="size-3" aria-hidden /> {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}