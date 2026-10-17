"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Copy, Eye, Inbox, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { FormSummary } from "@/lib/forms";

type Props = {
  form: FormSummary;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
};

const itemClass =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-black/5";

export function RowMenu({ form, onDuplicate, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative z-10">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Actions for ${form.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid size-8 place-items-center rounded-lg text-ink/60 hover:bg-black/5 hover:text-ink"
      >
        <MoreHorizontal className="size-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1 w-48 rounded-xl border border-black/[0.08] bg-white p-1.5 shadow-xl"
        >
          <Link role="menuitem" href={`/forms/${form.id}`} className={itemClass}>
            <Pencil className="size-4" /> Edit
          </Link>
          <Link role="menuitem" href={`/forms/${form.id}/preview`} className={itemClass}>
            <Eye className="size-4" /> Preview
          </Link>
          <Link role="menuitem" href={`/forms/${form.id}/responses`} className={itemClass}>
            <Inbox className="size-4" /> Responses
          </Link>
          <button
            role="menuitem"
            type="button"
            className={itemClass}
            onClick={() => {
              onDuplicate(form.id);
              setOpen(false);
            }}
          >
            <Copy className="size-4" /> Duplicate
          </button>
          <button
            role="menuitem"
            type="button"
            className={`${itemClass} text-red-600 hover:bg-red-50`}
            onClick={() => {
              setOpen(false);
              if (window.confirm(`Delete "${form.name}"? Its responses will be deleted too.`)) {
                onDelete(form.id);
              }
            }}
          >
            <Trash2 className="size-4" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}