/*
  Place at: app/signup/page.tsx
*/

import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import SignupForm from "@/components/auth/SignupForm";
import RefCapture from "@/components/RefCapture";

export const metadata: Metadata = {
  title: "Create your account | EventFlow Forms",
  description: "Create your free EventFlow Forms account. No payment required.",
};

export default function SignupPage() {
  return (
    <AuthShell
      headline="Great things start with a simple form."
      blurb="A registration. A conversation. Your next opportunity. Make it happen with EventFlow Forms."
      footnote="Your workspace. Your forms. Your community."
    >
      {/* Saves the friend's referral code (from ?ref=) so it counts after they sign up */}
      <RefCapture />
      {/* useSearchParams in SignupForm needs a Suspense boundary */}
      <Suspense fallback={null}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}