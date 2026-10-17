import { FileText, LayoutTemplate, Plus, Sparkles, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { label: "All forms", href: "/forms", icon: FileText },
  { label: "Create a form", href: "/forms/new", icon: Plus },
  { label: "Build with AI", href: "/forms/new/ai", icon: Sparkles },
  { label: "Templates", href: "/templates", icon: LayoutTemplate },
];