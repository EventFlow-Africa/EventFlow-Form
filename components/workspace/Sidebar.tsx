"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV } from "./nav";

type Props = {
  collapsed: boolean;
  /** Present on desktop only. The mobile drawer is never collapsed. */
  onToggle?: () => void;
  /** Called after a link is clicked (used to close the mobile drawer). */
  onNavigate?: () => void;
};

export function Sidebar({ collapsed, onToggle, onNavigate }: Props) {
  const pathname = usePathname();

  // Highlight the longest matching href, so /forms/abc lights up "All forms"
  // and /forms/new/ai lights up "Build with AI".
  const activeHref = NAV.filter(
    (n) => pathname === n.href || pathname.startsWith(`${n.href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="relative flex h-full flex-col bg-ink text-white">
      {/* Brand */}
      <div className={`flex h-16 items-center ${collapsed ? "justify-center" : "px-5"}`}>
        <Link href="/forms" className="flex items-center gap-2.5" aria-label="EventFlow Forms">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10">
            <span className="flex flex-col gap-[3px]">
              <span className="block h-[2.5px] w-4 rounded bg-lime" />
              <span className="block h-[2.5px] w-2.5 rounded bg-lime" />
            </span>
          </span>
          {!collapsed && (
            <span className="leading-none">
              <span className="font-dela block text-[15px]">EventFlow</span>
              <span className="text-xs text-white/60">Forms</span>
            </span>
          )}
        </Link>
      </div>

      {/* Edge toggle (desktop) */}
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={`${collapsed ? "Expand" : "Collapse"} sidebar (Ctrl/Cmd + B)`}
          className="absolute -right-3.5 top-[3.25rem] z-10 grid size-7 place-items-center rounded-full border border-black/[0.08] bg-white text-ink shadow-md transition hover:bg-lime"
        >
          {collapsed ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
        </button>
      )}

      {/* Nav */}
      <nav aria-label="Workspace" className={`mt-4 flex-1 ${collapsed ? "px-3" : "px-4"}`}>
        {!collapsed && <p className="mb-2 px-3 text-xs font-medium text-white/50">Workspace</p>}
        <ul className="space-y-1">
          {NAV.map(({ label, href, icon: Icon }) => {
            const active = href === activeHref;
            return (
              <li key={href} className="group relative">
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? label : undefined}
                  className={`flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition ${
                    collapsed ? "justify-center px-0" : "px-3"
                  } ${active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
                >
                  <Icon className={`size-[18px] shrink-0 ${active ? "text-lime" : ""}`} aria-hidden />
                  {!collapsed && <span className="whitespace-nowrap">{label}</span>}
                </Link>
                {collapsed && (
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full top-1/2 z-20 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-ink opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-within:opacity-100"
                  >
                    {label}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Workspace + log out */}
      <div className={`mb-4 ${collapsed ? "px-3" : "px-4"}`}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <span
              className="font-dela grid size-9 place-items-center rounded-full bg-lime text-sm text-ink"
              title="My workspace"
            >
              M
            </span>
            <Link
              href="/login"
              aria-label="Log out"
              title="Log out"
              className="grid size-9 place-items-center rounded-xl text-white/70 hover:bg-white/5 hover:text-white"
            >
              <LogOut className="size-[18px]" />
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <span className="font-dela grid size-9 shrink-0 place-items-center rounded-full bg-lime text-sm text-ink">
              M
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold">My workspace</p>
              <p className="truncate text-xs text-white/60">Free plan</p>
            </div>
            <Link
              href="/login"
              aria-label="Log out"
              title="Log out"
              className="grid size-8 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}