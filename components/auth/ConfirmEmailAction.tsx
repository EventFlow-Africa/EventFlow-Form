"use client";

/* Place at: components/auth/ConfirmEmailAction.tsx. Needs a <Suspense> around it (it reads ?code=). */

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FirebaseError } from "firebase/app";
import { applyActionCode } from "firebase/auth";
import { CheckCircle2, MailWarning } from "lucide-react";
import { sendVerificationEmail } from "@/lib/auth-client";
import { auth } from "@/lib/firebase";
import { toast } from "@/lib/toast";

type State = "ready" | "working" | "done" | "expired" | "error";
const CARRY = ["template", "plan", "billing", "next"];

export default function ConfirmEmailAction() {
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const [state, setState] = useState<State>(code ? "ready" : "expired");
  const [signedIn, setSignedIn] = useState(false);

  const qs = (() => {
    const out = new URLSearchParams();
    for (const k of CARRY) {
      const v = params.get(k);
      if (v) out.set(k, v);
    }
    const s = out.toString();
    return s ? `?${s}` : "";
  })();

  const confirm = async () => {
    setState("working");
    try {
      await applyActionCode(auth, code);
      await auth.authStateReady();
      setSignedIn(!!auth.currentUser);
      setState("done");
    } catch (err) {
      const c = err instanceof FirebaseError ? err.code : "";
      setState(c === "auth/invalid-action-code" || c === "auth/expired-action-code" ? "expired" : "error");
    }
  };

  const sendNew = async () => {
    try {
      await sendVerificationEmail();
      toast.success("We've sent a new email. Open the newest one.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send the email. Please try again.");
    }
  };

  if (state === "done") {
    return (
      <div>
        <span className="grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-[#0b1437]">Email confirmed</h1>
        <p className="mt-3 text-base text-[#5b6478]">
          {signedIn ? "Thanks. Your account is ready to set up." : "Thanks. Sign in to continue."}
        </p>
        <Link
          href={signedIn ? `/onboarding${qs}` : "/login"}
          className="mt-8 inline-flex h-12 items-center rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
        >
          Continue
        </Link>
      </div>
    );
  }

  if (state === "expired" || state === "error") {
    return (
      <div>
        <span className="grid size-14 place-items-center rounded-2xl bg-red-50 text-red-600">
          <MailWarning className="size-7" aria-hidden />
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-[#0b1437]">
          {state === "expired" ? "This link has expired or was already used" : "Something went wrong"}
        </h1>
        <p className="mt-3 text-base text-[#5b6478]">
          {state === "expired"
            ? "If you've already confirmed your email, you're all set. Otherwise ask for a new link."
            : "Please try again, or ask for a new link."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={sendNew}
            className="inline-flex h-12 items-center rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
          >
            Send a new email
          </button>
          <Link
            href="/login"
            className="inline-flex h-12 items-center rounded-xl border border-[#e3e8f0] bg-white px-6 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
          >
            Sign in
          </Link>
        </div>
        <p className="mt-4 text-sm text-[#5b6478]">&ldquo;Send a new email&rdquo; works when you&apos;re signed in on this browser.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-[#0b1437]">Confirm your email</h1>
      <p className="mt-3 text-base text-[#5b6478]">Press the button below to finish confirming your email address.</p>
      <button
        type="button"
        onClick={confirm}
        disabled={state === "working"}
        className="mt-8 inline-flex h-12 items-center rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
      >
        {state === "working" ? "Confirming…" : "Confirm my email"}
      </button>
    </div>
  );
}