"use client";

/* Place at: components/auth/VerifyEmailPending.tsx. Needs a <Suspense> around it (it reads the address). */

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { isEmailVerified, sendVerificationEmail, signOut } from "@/lib/auth-client";
import { toast } from "@/lib/toast";

const COOLDOWN = 10; // seconds the button waits after a send, only to stop double clicks
const CHECK_EVERY_MS = 5_000;
const CHECK_FOR_MS = 10 * 60_000;
/** Only these are passed along to the next page. */
const CARRY = ["template", "plan", "billing", "next"];

export default function VerifyEmailPending({ email }: { email: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);

  const qs = (() => {
    const out = new URLSearchParams();
    for (const k of CARRY) {
      const v = params.get(k);
      if (v) out.set(k, v);
    }
    const s = out.toString();
    return s ? `?${s}` : "";
  })();

  const goOn = useCallback(() => {
    router.replace(`/onboarding${qs}`);
    router.refresh();
  }, [router, qs]);

  const check = useCallback(
    async (manual: boolean) => {
      if (manual) setChecking(true);
      try {
        if (await isEmailVerified()) {
          goOn();
          return;
        }
        if (manual) toast.info("Your email isn't confirmed yet. Open the link we sent you, then try again.");
      } catch {
        if (manual) toast.error("Couldn't check right now. Please try again.");
      } finally {
        if (manual) setChecking(false);
      }
    },
    [goOn],
  );

  // Look again every few seconds while this tab is open and visible, for up to 10 minutes.
  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - started > CHECK_FOR_MS) {
        clearInterval(id);
        return;
      }
      void check(false);
    }, CHECK_EVERY_MS);
    return () => clearInterval(id);
  }, [check]);

  // Countdown for the Resend button.
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const resend = async () => {
    setSending(true);
    try {
      await sendVerificationEmail();
      toast.success("We've sent a new email. Check your inbox and your spam folder.");
      setCooldown(COOLDOWN);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send the email. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const wrongAddress = async () => {
    await signOut();
    router.push("/signup");
  };

  return (
    <div>
      <span className="grid size-14 place-items-center rounded-2xl bg-[#e3ebfb] text-[#14246b]">
        <MailCheck className="size-7" aria-hidden />
      </span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight text-[#0b1437]">Check your inbox</h1>
      <p className="mt-3 text-base text-[#5b6478]">
        We sent a confirmation link to <strong className="text-[#0b1437]">{email || "your email address"}</strong>. Open it and press
        the button to confirm. Check your spam folder if you can&apos;t see it.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void check(true)}
          disabled={checking}
          className="inline-flex h-12 items-center rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          {checking ? "Checking…" : "I've verified"}
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={sending || cooldown > 0}
          className="inline-flex h-12 items-center rounded-xl border border-[#e3e8f0] bg-white px-6 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
        >
          {sending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
        </button>
      </div>

      <p className="mt-6 text-sm text-[#5b6478]">
        Wrong address?{" "}
        <button type="button" onClick={wrongAddress} className="font-medium text-[#2a55d4] hover:underline">
          Sign out and start again
        </button>
      </p>
    </div>
  );
}