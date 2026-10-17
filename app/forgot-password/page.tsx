/*
  Place at: app/forgot-password/page.tsx
*/

import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset your password | EventFlow Forms",
  description: "Get a recovery link for your EventFlow Forms account.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      headline="Great things start with a simple form."
      blurb="A registration. A conversation. Your next opportunity. Make it happen with EventFlow Forms."
      footnote="Your workspace. Your forms. Your community."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}