/*
  Place at: app/login/page.tsx
*/

import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | EventFlow Forms",
  description: "Sign in to your EventFlow Forms workspace.",
};

export default function LoginPage() {
  return (
    <AuthShell
      headline="Great things start with a simple form."
      blurb="A registration. A conversation. Your next opportunity. Make it happen with EventFlow Forms."
      footnote="Your workspace. Your forms. Your community."
    >
      {/* useSearchParams in LoginForm needs a Suspense boundary */}
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}