import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import OnboardingForm from "@/components/onboarding/OnboardingForm";
import { getSession } from "@/lib/session";
import { getUserProfile } from "@/lib/user-profile";
import { isEmailVerified } from "@/lib/verification";

export const metadata: Metadata = {
  title: "Set up your workspace | EventFlow Forms",
};

// Reading the cookie must happen inside <Suspense> because cacheComponents is on.
async function Gate() {
  const session = await getSession();
  if (!session) redirect("/login");

  // Confirm the email first (Google accounts and existing users pass straight through).
  if (!(await isEmailVerified(session.uid))) redirect("/verify-email");

  const profile = await getUserProfile(session.uid);
  if (profile?.onboarded) redirect("/dashboard");

  return <OnboardingForm defaultName={profile?.name ?? ""} />;
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}