"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsUpDown, CreditCard, LogOut, Settings } from "lucide-react";

type Props = {
  name: string;
  email?: string | null;
  image?: string | null;
  collapsed?: boolean;
  onSignOut: () => void;
};

export function ProfileMenu({ name, email, image, collapsed = false, onSignOut }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const initials = name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "G";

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

  const avatar = image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" className="size-9 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#2a55d4] to-fuchsia-500 text-xs font-semibold text-white">
      {initials}
    </span>
  );

  return (
    <div ref={ref} className="relative">
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full left-0 z-50 mb-2 w-60 overflow-hidden rounded-xl border border-[#e3e8f0] bg-white p-1.5 shadow-xl"
          >
            <div className="px-3 py-2">
              <p className="truncate text-sm font-semibold text-[#0b1437]">{name}</p>
              {email && <p className="truncate text-xs text-[#5b6478]">{email}</p>}
            </div>
            <div className="my-1 h-px bg-[#e3e8f0]" />

            <Link
              href="/dashboard/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#0b1437] transition hover:bg-[#f3f5fb]"
            >
              <Settings className="size-4 text-[#5b6478]" aria-hidden /> Settings
            </Link>
            <Link
              href="/dashboard/billing"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#0b1437] transition hover:bg-[#f3f5fb]"
            >
              <CreditCard className="size-4 text-[#5b6478]" aria-hidden /> Billing
            </Link>

            <div className="my-1 h-px bg-[#e3e8f0]" />
            <button
              type="button"
              role="menuitem"
              onClick={onSignOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 transition hover:bg-red-50"
            >
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/10"
      >
        {avatar}
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium text-white">{name}</span>
              {email && <span className="block truncate text-xs text-white/60">{email}</span>}
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-white/50" aria-hidden />
          </>
        )}
      </button>
    </div>
  );
}