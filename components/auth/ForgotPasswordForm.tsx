"use client";

/*
  Place at: components/auth/ForgotPasswordForm.tsx
*/

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requestPasswordReset } from "@/lib/auth-client";
import { Field, FormError } from "./AuthParts";
import Logo from "../Logo";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSentTo("");

    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      await requestPasswordReset(value);
      setSentTo(value);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <figure className="md:hidden flex items-center justify-center mb-10">
        <Logo size="md" tone="dark" />
      </figure>
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        Reset your password
      </h1>
      <p className="mt-5 text-base text-[#5b6478]">We&apos;ll send a recovery link to your inbox.</p>

      <form noValidate onSubmit={onSubmit} className="mt-10 space-y-6">
        <Field
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          error={error}
        />

        <FormError message={formError} />

        {sentTo && (
          <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            If there&apos;s an account for {sentTo}, a recovery link is on its way. Check your inbox and spam folder.
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#14246b] text-sm font-medium text-white shadow-sm transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          <ArrowRight className="size-4" aria-hidden /> {busy ? "Sending…" : sentTo ? "Send again" : "Send reset link"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm">
        <Link href="/login" className="font-medium text-[#14246b] hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}