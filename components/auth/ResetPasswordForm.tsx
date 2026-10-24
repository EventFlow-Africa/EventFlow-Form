"use client";

/* Place at: components/auth/ResetPasswordForm.tsx. Needs a <Suspense> around it (it reads ?code=). */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FirebaseError } from "firebase/app";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Field, FormError } from "./AuthParts";

type Phase = "checking" | "ready" | "invalid";

export default function ResetPasswordForm() {
  const router = useRouter();
  const code = useSearchParams().get("code") ?? "";

  const [phase, setPhase] = useState<Phase>(code ? "checking" : "invalid");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  // Check the code is still good (this does not use it up) and find out which address it is for.
  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    verifyPasswordResetCode(auth, code)
      .then((address) => {
        if (cancelled) return;
        setEmail(address);
        setPhase("ready");
      })
      .catch(() => {
        if (!cancelled) setPhase("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (password.length < 8) {
      setFieldError("Use at least 8 characters.");
      return;
    }
    setFieldError("");
    setBusy(true);
    try {
      await confirmPasswordReset(auth, code, password);
      router.push("/login?reset=1");
    } catch (err) {
      const c = err instanceof FirebaseError ? err.code : "";
      if (c === "auth/expired-action-code" || c === "auth/invalid-action-code") setPhase("invalid");
      else if (c === "auth/weak-password") setFieldError("Choose a stronger password (at least 8 characters).");
      else setFormError("Couldn't change your password. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (phase === "checking") return <p className="text-base text-[#5b6478]">One moment…</p>;

  if (phase === "invalid") {
    return (
      <div>
        <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">This link has expired</h1>
        <p className="mt-5 text-base text-[#5b6478]">
          Reset links work once and expire soon. Ask for a new one and we&apos;ll email it to you.
        </p>
        <Link
          href="/forgot-password"
          className="mt-8 inline-flex h-12 items-center rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
        >
          Get a new link
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">Choose a new password</h1>
      <p className="mt-5 text-base text-[#5b6478]">
        For <strong className="text-[#0b1437]">{email}</strong>
      </p>

      <form noValidate onSubmit={onSubmit} className="mt-8 space-y-6">
        <Field
          id="new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setFieldError("");
          }}
          error={fieldError}
        />
        <FormError message={formError} />
        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center rounded-lg bg-[#14246b] text-sm font-medium text-white shadow-sm transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
    </>
  );
}