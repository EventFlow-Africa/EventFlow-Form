"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Logo from "@/components/Logo";
import type { WorkspaceUser } from "@/lib/workspace-session";
import { NAV_ITEMS, isNavActive } from "./nav";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40";

export default function Sidebar({
  collapsed,
  onToggle,
  onClose,
  onNavigate,
  onSignOut,
  user,
}: {
  collapsed: boolean;
  onToggle?: () => void;
  onClose?: () => void;
  onNavigate?: () => void;
  onSignOut: () => void;
  user: WorkspaceUser;
}) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Workspace"
      className={`flex h-full flex-col bg-[#081030] text-white transition-[width] duration-200 ${
        collapsed ? "w-[4.75rem]" : "w-[17.5rem]"
      }`}
    >
      {/* Header */}
      <div
        className={`flex pt-6 ${
          collapsed ? "flex-col items-center gap-4 px-3" : "items-center justify-between px-5"
        }`}
      >
        <Logo tone="light" compact={collapsed} href="/dashboard" />

        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className={`grid size-9 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white ${focusRing}`}
          >
            <X className="size-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`grid size-9 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white ${focusRing}`}
          >
            {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>
        )}
      </div>

      {/* Section label */}
      {collapsed ? (
        <div className="mx-4 my-5 h-px bg-white/10" aria-hidden />
      ) : (
        <p className="mb-3 mt-8 px-5 text-[11px] font-medium uppercase tracking-wider text-white/50">Workspace</p>
      )}

      {/* Navigation */}
      <nav aria-label="Workspace navigation" className="min-h-0 flex-1 overflow-y-auto px-3">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item, pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-10 items-center gap-3 rounded-xl text-[15px] transition ${focusRing} ${
                    collapsed ? "justify-center" : "px-3.5"
                  } ${active ? "bg-[#16286f] text-white" : "text-white/80 hover:bg-white/5 hover:text-white"}`}
                >
                  <item.icon className="size-[18px] shrink-0" aria-hidden />
                  <span className={collapsed ? "sr-only" : "truncate"}>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Account */}
      <div className={`pb-3 ${collapsed ? "px-3" : "px-4"}`}>
        <button
          type="button"
          onClick={onSignOut}
          title={collapsed ? "Sign out" : undefined}
          className={`mt-3 flex h-11 w-full items-center gap-2.5 rounded-xl text-sm text-white/60 transition hover:bg-white/5 hover:text-white ${focusRing} ${
            collapsed ? "justify-center" : "px-5"
          }`}
        >
          <LogOut className="size-[18px] shrink-0" aria-hidden />
          <span className={collapsed ? "sr-only" : ""}>Sign out</span>
        </button>
      </div>
    </aside>
  );
}