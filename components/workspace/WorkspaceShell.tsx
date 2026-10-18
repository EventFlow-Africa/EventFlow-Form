"use client";

/*
  Sidebar + page area. Remembers whether the sidebar is collapsed, and turns the
  sidebar into a slide-over menu on phones and tablets.
  Place at: components/workspace/WorkspaceShell.tsx
*/

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import Logo from "@/components/Logo";
import { signOut } from "@/lib/auth-client";
import type { WorkspaceUser } from "@/lib/workspace-session";
import Sidebar from "./Sidebar";

const STORAGE_KEY = "ef-sidebar-collapsed";

export default function WorkspaceShell({ user, children }: { user: WorkspaceUser; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Restore the saved state after mount (avoids a server/client mismatch).
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      /* storage unavailable: stay expanded */
    }
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  // Close the drawer after navigating.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Escape closes the drawer; page doesn't scroll behind it.
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const onSignOut = async () => {
    try {
      await signOut();
      router.push("/login");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Couldn't sign out. Please try again.");
    }
  };

  return (
    <div className="flex min-h-screen bg-[#f7f9fd]">
      {/* Desktop sidebar */}
      <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
        <Sidebar collapsed={collapsed} onToggle={toggle} onSignOut={onSignOut} user={user} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-[#e3e8f0] bg-white/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            className="grid size-9 place-items-center rounded-md text-[#0b1437] transition hover:bg-[#f6f8fc]"
          >
            <Menu className="size-5" />
          </button>
          <Logo href="/dashboard" />
        </header>

        <main className="flex-1 px-5 py-8 sm:px-8 lg:px-14 lg:py-12">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/50" onClick={closeMobile} aria-hidden />
          <div className="relative h-full w-[17.5rem] max-w-[85vw]">
            <Sidebar
              collapsed={false}
              onClose={closeMobile}
              onNavigate={closeMobile}
              onSignOut={onSignOut}
              user={user}
            />
          </div>
        </div>
      )}
    </div>
  );
}