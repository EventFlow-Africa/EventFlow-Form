/*
  Split-screen layout shared by /signup and /login.
  Place at: components/auth/AuthShell.tsx
*/

import { Sparkles } from "lucide-react";
import Logo from "@/components/Logo";

export default function AuthShell({
  headline,
  blurb,
  footnote,
  children,
}: {
  headline: string;
  blurb: string;
  footnote: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="flex flex-col justify-between bg-[#081030] px-8 py-10 text-white sm:px-12 lg:px-[88px] lg:py-[88px]">
        <Logo tone="light" />

        <div className="my-16 lg:my-0">
          <Sparkles className="size-12 text-[#2a55d4]" strokeWidth={1.5} aria-hidden />
          <p className="font-dela mt-10 max-w-xl text-4xl font-normal leading-[1.15] sm:text-5xl lg:text-6xl">
            {headline}
          </p>
          <p className="mt-10 max-w-md text-lg leading-relaxed text-white/80">{blurb}</p>
        </div>

        <p className="text-sm text-white/80">{footnote}</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center bg-white">
        <div className="mx-auto w-full max-w-[33rem] px-6 py-14 sm:py-16">{children}</div>
      </main>
    </div>
  );
}