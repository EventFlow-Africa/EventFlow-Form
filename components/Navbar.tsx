"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import Logo from "@/public/images/logo.png"
import Image from "next/image";

const LINKS = [
  { href: "/templates", label: "Templates" },
  { href: "/pricing", label: "Pricing" },
  { href: "/login", label: "Sign in" },
];

const desktopList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.15 } },
};

const desktopItem = {
  hidden: { opacity: 0, y: -8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

const mobileList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};

const mobileItem = {
  hidden: { opacity: 0, x: -12 },
  show: { opacity: 1, x: 0, transition: { duration: 0.25 } },
};

export default function Navbar() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.header
        initial={{ y: -56, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="sticky top-0 z-30 border-b border-[#e3e8f0] bg-white/90 backdrop-blur"
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Image src={Logo} alt="logo" width={120} />

          {/* Desktop and tablet */}
          <motion.nav
            variants={desktopList}
            initial="hidden"
            animate="show"
            className="hidden items-center gap-7 text-sm font-medium text-[#0b1437] sm:flex"
            aria-label="Main"
          >
            {LINKS.map((l) => (
              <motion.div key={l.label} variants={desktopItem}>
                <Link href={l.href} className="transition hover:text-[#2a55d4]">
                  {l.label}
                </Link>
              </motion.div>
            ))}
          </motion.nav>

          {/* Small phones */}
          <motion.button
            type="button"
            onClick={() => setOpen((v) => !v)}
            whileTap={{ scale: 0.9 }}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-9 place-items-center rounded-md text-[#0b1437] transition hover:bg-[#f6f8fc] sm:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={open ? "close" : "open"}
                initial={{ opacity: 0, rotate: -90, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 90, scale: 0.8 }}
                transition={{ duration: 0.15 }}
                className="grid place-items-center"
              >
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.nav
              id="mobile-menu"
              aria-label="Mobile"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="overflow-hidden border-t border-[#e3e8f0] bg-white sm:hidden"
            >
              <motion.ul
                variants={mobileList}
                initial="hidden"
                animate="show"
                className="divide-y divide-[#e3e8f0] px-5 py-3"
              >
                {LINKS.map((l) => (
                  <motion.li key={l.label} variants={mobileItem}>
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className="block py-3 text-sm font-medium text-[#0b1437]"
                    >
                      {l.label}
                    </Link>
                  </motion.li>
                ))}
              </motion.ul>
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.header>
    </MotionConfig>
  );
}