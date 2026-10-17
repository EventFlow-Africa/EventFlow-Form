"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Sidebar } from "./Sidebar";

const STORAGE_KEY = "ef-forms-sidebar-collapsed";
const EXPANDED = 272;
const COLLAPSED = 76;

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // The form editor (/forms/<id>) needs the full width. Other pages stay in a centered column.
  const fullBleed = /^\/forms\/(?!new(\/|$))[^/]+/.test(pathname);
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Restore the saved preference once on the client.
  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "1") setCollapsed(true);
    } catch {}
    setReady(true);
  }, []);

  // Save it whenever it changes (after the first read).
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
    } catch {}
  }, [collapsed, ready]);

  const toggle = useCallback(() => setCollapsed((c) => !c), []);

  // Ctrl/Cmd + B toggles the sidebar. Esc closes the mobile drawer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggle();
      }
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen">
        {/* Desktop sidebar */}
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? COLLAPSED : EXPANDED }}
          transition={{ type: "spring", stiffness: 380, damping: 36 }}
          className="sticky top-0 z-20 hidden h-screen shrink-0 lg:block"
        >
          <Sidebar collapsed={collapsed} onToggle={toggle} />
        </motion.aside>

        {/* Mobile drawer */}
        <AnimatePresence>
          {drawerOpen && (
            <>
              <motion.div
                key="overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
                className="fixed inset-0 z-40 bg-ink/50 lg:hidden"
                aria-hidden
              />
              <motion.aside
                key="drawer"
                initial={{ x: -EXPANDED }}
                animate={{ x: 0 }}
                exit={{ x: -EXPANDED }}
                transition={{ type: "tween", duration: 0.22 }}
                className="fixed inset-y-0 left-0 z-50 w-[272px] lg:hidden"
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
              >
                <Sidebar collapsed={false} onNavigate={() => setDrawerOpen(false)} />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="absolute right-3 top-4 grid size-8 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="size-4" />
                </button>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="min-w-0 flex-1">
          {/* Mobile top bar */}
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-black/[0.08] bg-mist/90 px-4 backdrop-blur lg:hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="grid size-9 place-items-center rounded-lg hover:bg-black/5"
            >
              <Menu className="size-5" />
            </button>
            <Link href="/forms" className="font-dela text-[15px]">
              EventFlow <span className="font-sans text-xs font-normal text-ink/60">Forms</span>
            </Link>
            <span className="size-9" aria-hidden />
          </header>

          <main className={fullBleed ? "" : "mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 lg:py-12"}>{children}</main>
        </div>
      </div>
    </MotionConfig>
  );
}