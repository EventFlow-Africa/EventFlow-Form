"use client";

/*
  Place at: components/onboarding/OnboardingForm.tsx
*/

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Logo from "@/components/Logo";
import Listbox from "@/components/ui/Listbox";
import { useAuthContext } from "@/components/auth/AuthParts";
import { completeOnboarding } from "@/lib/workspace-client";

/** Where people land once onboarding is done. Change to your workspace route. */
const AFTER_ONBOARDING = "/dashboard";

/** Each answer maps to a template category so the workspace can suggest the right templates. */
const USE_CASES = [
  { label: "Event registration", category: "Events" },
  { label: "Lead generation", category: "Leads" },
  { label: "Application", category: "Applications" },
  { label: "Survey / feedback", category: "Surveys" },
  { label: "Contact / enquiry", category: "Business" },
  { label: "Waitlist", category: "Product launches" },
  { label: "General", category: undefined },
];

export default function OnboardingForm() {
  const router = useRouter();
  const { template, qs } = useAuthContext();

  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [useCase, setUseCase] = useState(
    // If they arrived from a template, start on the matching answer.
    USE_CASES.find((u) => template && u.category === template.category)?.label ?? USE_CASES[0].label,
  );
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!name.trim()) {
      setNameError("Tell us what to call you.");
      return;
    }

    setBusy(true);
    try {
      await completeOnboarding({ name: name.trim(), useCase });
      router.push(`${AFTER_ONBOARDING}${qs}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-[44.5rem] px-6 pb-20 pt-16 sm:pt-24">
        <Logo />

        <p className="mt-16 text-lg font-medium text-[#2a55d4] sm:mt-20">A fresh start</p>
        <h1 className="font-dela mt-5 max-w-xl text-4xl font-normal leading-[1.15] text-[#0b1437] sm:text-5xl">
          Let&apos;s make this your workspace.
        </h1>
        <p className="mt-6 text-lg text-[#5b6478]">
          Your Free plan includes two forms and 100 total submissions.
        </p>

        <form noValidate onSubmit={onSubmit} className="mt-14 space-y-8">
          <div>
            <label htmlFor="name" className="mb-3 block text-base font-medium text-[#0b1437]">
              What should we call you?
            </label>
            <input
              id="name"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameError("");
              }}
              aria-invalid={!!nameError}
              aria-describedby={nameError ? "name-error" : undefined}
              className="h-[54px] w-full rounded-xl border border-[#e3e8f0] bg-white px-5 text-base text-[#0b1437] shadow-sm outline-none transition focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10"
            />
            {nameError && (
              <p id="name-error" role="alert" className="mt-2 text-sm text-red-600">
                {nameError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="use-case" className="mb-3 block text-base font-medium text-[#0b1437]">
              What will you use forms for?
            </label>
            <Listbox id="use-case" value={useCase} onChange={setUseCase} options={USE_CASES.map((u) => u.label)} />
          </div>

          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-[60px] items-center gap-3 rounded-xl bg-[#14246b] px-8 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
          >
            <ArrowRight className="size-5" aria-hidden /> {busy ? "Setting up…" : "Enter my workspace"}
          </button>
        </form>
      </div>
    </main>
  );
}