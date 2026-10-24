/*
  Where the reset email's button leads. Place at: app/reset-password/page.tsx
  The code in the address is a secret, so browsers are told not to share it and not to index the page.
*/

import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password | EventFlow Forms",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      headline="Back in, safely."
      blurb="Choose a new password for your account."
      footnote="Your workspace. Your forms. Your community."
    >
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}