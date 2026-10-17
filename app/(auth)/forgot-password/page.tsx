"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Field } from "@/components/auth/Field";
import { sendPasswordReset } from "@/lib/auth";

const COOLDOWN = 30;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [wait, setWait] = useState(0);

  // Counts down so people can't spam the resend button.
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(address: string) {
    setLoading(true);
    setError("");
    const res = await sendPasswordReset(address);
    setLoading(false);
    if (!res.ok) return setError(res.message);
    setSentTo(address);
    setWait(COOLDOWN);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) return setError("Enter a valid email address.");
    send(value);
  }

  const backToLogin = (
    <Link href="/login" className="inline-flex items-center gap-2 font-semibold text-indigo hover:underline">
      <ArrowLeft className="size-4" /> Back to log in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthShell
        title="Check your inbox"
        subtitle={`If there's an account for ${sentTo}, we've sent a link to reset your password.`}
        footer={backToLogin}
      >
        <div className="space-y-5">
          <span className="grid size-12 place-items-center rounded-2xl bg-indigo-soft text-indigo">
            <MailCheck className="size-6" aria-hidden />
          </span>
          <p className="text-sm leading-relaxed text-ink/70">
            It can take a minute or two. Check your spam folder if you don&apos;t see it.
          </p>

          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => send(sentTo)}
              disabled={loading || wait > 0}
              className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-sm font-semibold transition hover:border-ink disabled:opacity-50 disabled:hover:border-black/[0.08]"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {wait > 0 ? `Send again in ${wait}s` : "Send again"}
            </button>
            <button
              type="button"
              onClick={() => { setSentTo(""); setError(""); }}
              className="rounded-full px-5 py-3 text-sm font-semibold text-ink/70 hover:text-ink"
            >
              Use a different email
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to set a new one."
      footer={backToLogin}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo disabled:opacity-60"
        >
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading ? "Sending" : "Send reset link"}
        </button>
      </form>
    </AuthShell>
  );
}