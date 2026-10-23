import { Sparkles } from "lucide-react";
import Logo from "@/components/Logo";
import { url } from "inspector";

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
      <aside className="flex flex-col justify-between bg-[#081030] px-8 py-10 text-white sm:px-12 lg:px-[88px] lg:py-[88px] bg-[url('/images/auth.png')] bg-contain bg-no-repeat bg-top">
        {/* <Logo tone="light" size="3xl" /> */}
      </aside>
      <main className="flex items-center bg-white">
        <div className="mx-auto w-full max-w-[33rem] px-6 py-14 sm:py-16">{children}</div>
      </main>
    </div>
  );
}