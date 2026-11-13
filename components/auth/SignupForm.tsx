"use client";

/*
  Place at: components/auth/SignupForm.tsx
*/

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { signInWithProvider, signUpWithEmail, type Provider } from "@/lib/auth-client";
import { emailProblem } from "@/lib/email-check-client";
import { Field, FormError, SocialButtons, useAuthContext } from "./AuthParts";
import Logo from "../Logo";

/** Where people land after creating an account. Change to your workspace route. */
const AFTER_SIGNUP = "/onboarding";

type Values = { name: string; email: string; password: string };
type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values): Errors {
  const e: Errors = {};
  if (!v.name.trim()) e.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v.email.trim()) || /\.\./.test(v.email)) e.email = "Enter a valid email address.";
  if (v.password.length < 8) e.password = "Use at least 8 characters.";
  return e;
}

export default function SignupForm() {
  const router = useRouter();
  const { template, planName, billing, qs } = useAuthContext();

  const [values, setValues] = useState<Values>({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((s) => ({ ...s, [k]: e.target.value }));
    setErrors((s) => ({ ...s, [k]: undefined }));
  };

  const finish = () => router.push(`${AFTER_SIGNUP}${qs}`);
  const fail = (err: unknown) =>
    setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      // Is the email address real? Checked before anything is created or sent.
      const problem = await emailProblem(values.email.trim());
      if (problem) {
        setErrors((s) => ({ ...s, email: problem }));
        return;
      }
      const { needsVerification } = await signUpWithEmail({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      // Email-and-password accounts confirm their email first (we've just sent the link).
      if (needsVerification) router.push(`/verify-email${qs}`);
      else finish();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const onProvider = async (p: Provider) => {
    setFormError("");
    setBusy(true);
    try {
      await signInWithProvider(p);
      finish();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <figure className="md:hidden flex items-center justify-center mb-10">
        <Logo size="md" tone="dark" />
      </figure>
      <h1 className="font-dela max-w-sm text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        Start collecting possibilities.
      </h1>
      <p className="mt-5 text-base text-[#5b6478]">Create your free account. No payment required.</p>

      {(template || planName) && (
        <p className="mt-3 text-sm font-medium text-[#2a55d4]">
          {template && <>Starting with the {template.name} template. </>}
          {planName && (
            <>
              Selected plan: {planName}
              {billing === "yearly" ? " (billed yearly)" : ""}.
            </>
          )}
        </p>
      )}

      <SocialButtons busy={busy} onProvider={onProvider} />

      <form noValidate onSubmit={onSubmit} className="space-y-6">
        <Field id="name" label="Your name" autoComplete="name" value={values.name} onChange={set("name")} error={errors.name} />
        <Field
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={set("email")}
          error={errors.email}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={set("password")}
          error={errors.password}
        />

        <FormError message={formError} />

        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#14246b] text-sm font-medium text-white shadow-sm transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          <ArrowRight className="size-4" aria-hidden /> {busy ? "Creating account…" : "Create free account"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-[#5b6478]">
        Already have an account?{" "}
        <Link href={`/login${qs}`} className="ml-2 font-medium text-[#14246b] hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}