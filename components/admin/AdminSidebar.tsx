"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, ArrowLeft, ChevronsLeft, ChevronsRight, CreditCard, FileText,
  LayoutDashboard, LogOut, ScrollText, Settings, ShieldCheck, Users, X,
} from "lucide-react";
import Logo from "@/components/Logo";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/forms", label: "Forms", icon: FileText },
  { href: "/admin/plans", label: "Plans", icon: CreditCard },
  { href: "/admin/system", label: "System", icon: Activity },
  { href: "/admin/admins", label: "Admins", icon: ShieldCheck },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

type Props = {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSignOut: () => void;
  admin: { name: string; email: string; role: "super_admin" | "admin" };
};

export default function AdminSidebar({
  collapsed, onToggleCollapse, mobileOpen, onCloseMobile, onSignOut, admin,
}: Props) {
  const pathname = usePathname();
  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  // On the mobile drawer we always show full labels.
  const narrow = collapsed && !mobileOpen;

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          aria-label="Close menu"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 flex flex-col bg-[#081030] text-white transition-all duration-200",
          "lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          narrow ? "w-[72px]" : "w-64",
        ].join(" ")}
      >
        {/* Logo + badge */}
        <div className="flex items-start justify-between px-4 pb-3 pt-5">
          <div className="min-w-0">
            {!narrow && <Logo tone="light" href="/admin" />}
            <span
              className={[
                "mt-2 inline-block rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#0b1437]",
                narrow ? "mx-auto" : "",
              ].join(" ")}
            >
              ADMIN
            </span>
          </div>
          <button
            onClick={onCloseMobile}
            aria-label="Close menu"
            className="rounded-md p-1 text-white/70 hover:bg-white/10 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav className="mt-2 flex-1 space-y-1 overflow-y-auto px-3">
          {NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(href, exact);
            return (
              <Link
                key={href}
                href={href}
                onClick={onCloseMobile}
                title={narrow ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-[#16286f] text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
                  narrow ? "justify-center" : "",
                ].join(" ")}
              >
                <Icon size={18} className="shrink-0" />
                {!narrow && <span>{label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="space-y-1 border-t border-white/10 px-3 py-3">
          <Link
            href="/dashboard"
            title={narrow ? "Back to customer app" : undefined}
            className={[
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 hover:bg-white/5 hover:text-white",
              narrow ? "justify-center" : "",
            ].join(" ")}
          >
            <ArrowLeft size={18} className="shrink-0" />
            {!narrow && <span>Back to customer app</span>}
          </Link>
          <button
            onClick={onSignOut}
            title={narrow ? "Sign out" : undefined}
            className={[
              "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 hover:bg-white/5 hover:text-white",
              narrow ? "justify-center" : "",
            ].join(" ")}
          >
            <LogOut size={18} className="shrink-0" />
            {!narrow && <span>Sign out</span>}
          </button>

          {!narrow && (
            <div className="px-3 pt-2">
              <p className="truncate text-xs font-semibold text-white">{admin.name || admin.email}</p>
              <p className="truncate text-[11px] text-white/50">
                {admin.role === "super_admin" ? "Super admin" : "Admin"}
              </p>
            </div>
          )}

          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="mt-1 hidden w-full items-center justify-center rounded-lg py-2 text-white/50 hover:bg-white/5 hover:text-white lg:flex"
          >
            {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          </button>
        </div>
      </aside>
    </>
  );
}