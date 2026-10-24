/*
  "Check your inbox" page. Place at: app/verify-email/page.tsx
*/

import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import VerifyEmailPending from "@/components/auth/VerifyEmailPending";
import { getSession } from "@/lib/session";
import { isEmailVerified } from "@/lib/verification";

export const metadata: Metadata = {
  title: "Confirm your email | EventFlow Forms",
  robots: { index: false },
};

async function Pending() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (await isEmailVerified(session.uid)) redirect("/onboarding");
  return <VerifyEmailPending email={session.email ?? ""} />;
}

export default function VerifyEmailPage() {
  return (
    <AuthShell
      headline="One quick step before we start."
      blurb="Confirm your email address so we can keep your account and your forms safe."
      footnote="Your workspace. Your forms. Your community."
    >
      <Suspense fallback={null}>
        <Pending />
      </Suspense>
    </AuthShell>
  );
}