/*
  Place at: app/onboarding/page.tsx
*/

import { Suspense } from "react";
import type { Metadata } from "next";
import OnboardingForm from "@/components/onboarding/OnboardingForm";

export const metadata: Metadata = {
  title: "Set up your workspace | EventFlow Forms",
};

export default function OnboardingPage() {
  return (
    // useSearchParams (inside OnboardingForm) needs a Suspense boundary
    <Suspense fallback={null}>
      <OnboardingForm />
    </Suspense>
  );
}