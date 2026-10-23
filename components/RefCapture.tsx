"use client";

import { useEffect } from "react";

/**
 * Remembers the referral code from a link like /signup?ref=ABCD2345 for 30 days, so it survives
 * the friend browsing around or signing up with Google. Renders nothing.
 * Put it once on the signup page (and the home page if the link can land there).
 */
export default function RefCapture() {
  useEffect(() => {
    try {
      const code = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
      if (code && /^[A-Z0-9]{6,12}$/.test(code)) {
        document.cookie = `ef_ref=${code}; Max-Age=${30 * 86400}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      }
    } catch {
      /* cookies blocked: the referral simply isn't recorded */
    }
  }, []);
  return null;
}