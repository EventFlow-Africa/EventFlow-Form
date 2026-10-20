"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { FilePlus, Plus, Sparkles, Upload } from "lucide-react";

export const CREATE_OPTIONS = [
  { label: "Build with AI", desc: "Describe it, we create it", href: "/dashboard/build", icon: Sparkles },
  { label: "Start from scratch", desc: "Begin with a blank form", href: "/dashboard/forms/blank", icon: FilePlus },
  { label: "Import form", desc: "Bring in an existing form", href: "/dashboard/forms/import", icon: Upload },
];

export function CreateFormFab() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3 sm:bottom-8 sm:right-8">
      {/* Menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.18 }}
            className="w-64 origin-bottom-right overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white p-1.5 shadow-xl"
          >
            {CREATE_OPTIONS.map(({ label, desc, href, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                role="menuitem"
                prefetch={false}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-[#f3f5fb]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#edf1f8] text-[#14246b]">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-semibold text-[#0b1437]">{label}</span>
                  <span className="block text-xs text-[#5b6478]">{desc}</span>
                </span>
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Button (bobs gently while closed) */}
      <div className={`relative ${open ? "" : "float-btn"}`}>
        {!open && (
          <span
            aria-hidden
            className="absolute inset-0 animate-ping rounded-full bg-fuchsia-500/30 motion-reduce:hidden"
          />
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Create form"
          className="gradient-btn group relative flex h-14 items-center rounded-full px-4 text-white shadow-[0_10px_30px_rgba(217,70,239,0.35)] transition-transform hover:scale-[1.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-300 focus-visible:ring-offset-2"
        >
          <Plus
            className={`size-6 shrink-0 transition-transform duration-300 ${open ? "rotate-45" : ""}`}
            aria-hidden
          />
          {/* Label reveals on hover/focus */}
          <span
            className={`overflow-hidden whitespace-nowrap text-base font-medium transition-all duration-300 group-hover:ml-2 group-hover:max-w-[8rem] group-hover:opacity-100 group-focus-visible:ml-2 group-focus-visible:max-w-[8rem] group-focus-visible:opacity-100 ${
              open ? "ml-2 max-w-[8rem] opacity-100" : "ml-0 max-w-0 opacity-0"
            }`}
          >
            Create form
          </span>
        </button>
      </div>
    </div>
  );
}