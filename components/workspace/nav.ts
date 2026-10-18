/*
  Workspace navigation, defined once.
  Place at: components/workspace/nav.ts

  Everything lives under /dashboard so it never collides with the public
  /templates and /pricing pages.
*/

import {
  Contact,
  CreditCard,
  FileText,
  Globe,
  Home,
  LayoutTemplate,
  Plus,
  Settings,
  Sparkles,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Custom active rule when "starts with href" isn't right */
  isActive?: (pathname: string) => boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: Home, isActive: (p) => p === "/dashboard" },
  { label: "Templates", href: "/dashboard/templates", icon: LayoutTemplate },
  { label: "Contacts", href: "/dashboard/contacts", icon: Contact },
  { label: "Automations", href: "/dashboard/automations", icon: Workflow },
  { label: "Team", href: "/dashboard/team", icon: Users },
  { label: "Custom domains", href: "/dashboard/domains", icon: Globe },
  { label: "Billing", href: "/dashboard/billing", icon: CreditCard },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
  {
    label: "All forms",
    href: "/dashboard/forms",
    icon: FileText,
    isActive: (p) => p === "/dashboard/forms" || (p.startsWith("/dashboard/forms/") && p !== "/dashboard/forms/new"),
  },
  { label: "Create a form", href: "/dashboard/forms/new", icon: Plus, isActive: (p) => p === "/dashboard/forms/new" },
  { label: "Build with AI", href: "/dashboard/build", icon: Sparkles },
];

export const isNavActive = (item: NavItem, pathname: string) =>
  item.isActive ? item.isActive(pathname) : pathname === item.href || pathname.startsWith(`${item.href}/`);