"use client";

/*
  Place at: components/auth/LoginForm.tsx
*/

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { signInWithEmail, signInWithProvider, type Provider } from "@/lib/auth-client";
import { Field, FormError, SocialButtons, useAuthContext } from "./AuthParts";
import Logo from "../Logo";

/** Where people land after signing in. Change to your workspace route. */
const AFTER_LOGIN = "/dashboard";

type Values = { email: string; password: string };
type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values): Errors {
  const e: Errors = {};
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!v.password) e.password = "Enter your password.";
  return e;
}

export default function LoginForm() {
  const router = useRouter();
  const { qs } = useAuthContext();
  const justReset = useSearchParams().get("reset") === "1";

  const [values, setValues] = useState<Values>({ email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((s) => ({ ...s, [k]: e.target.value }));
    setErrors((s) => ({ ...s, [k]: undefined }));
  };

  const finish = () => router.push(`${AFTER_LOGIN}${qs}`);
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
      await signInWithEmail({ email: values.email.trim(), password: values.password });
      finish();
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
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">Welcome back.</h1>
      <p className="mt-5 text-base text-[#5b6478]">Sign in to pick up where you left off.</p>
      {justReset && (
        <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          Your password was changed. Sign in with your new password.
        </p>
      )}

      <SocialButtons busy={busy} onProvider={onProvider} />

      <form noValidate onSubmit={onSubmit} className="space-y-6">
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
          autoComplete="current-password"
          value={values.password}
          onChange={set("password")}
          error={errors.password}
          action={
            <Link href="/forgot-password" className="text-xs font-medium text-[#14246b] hover:underline">
              Forgot password?
            </Link>
          }
        />

        <FormError message={formError} />

        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#14246b] text-sm font-medium text-white shadow-sm transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          <ArrowRight className="size-4" aria-hidden /> {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-[#5b6478]">
        New to EventFlow Forms?{" "}
        <Link href={`/signup${qs}`} className="ml-2 font-medium text-[#14246b] hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}