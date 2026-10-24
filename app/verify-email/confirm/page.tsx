/*
  The page the email link opens. Place at: app/verify-email/confirm/page.tsx
  The code in the address is a secret, so this page tells browsers not to share it and not to be indexed.
  It only uses the code when the person presses the button (email scanners open links before people do).
*/

import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import ConfirmEmailAction from "@/components/auth/ConfirmEmailAction";

export const metadata: Metadata = {
  title: "Confirm your email | EventFlow Forms",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function ConfirmEmailPage() {
  return (
    <AuthShell
      headline="Almost there."
      blurb="Press the button to confirm your email address."
      footnote="Your workspace. Your forms. Your community."
    >
      <Suspense fallback={null}>
        <ConfirmEmailAction />
      </Suspense>
    </AuthShell>
  );
}