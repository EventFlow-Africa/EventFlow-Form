import Link from "next/link";
import { ArrowRight, Pencil, Sparkles, Upload } from "lucide-react";

export default function StartOptions() {
  return (
    <>
      <div className="mt-10 grid gap-5 md:grid-cols-[1.25fr_1fr]">
        {/* AI */}
        <section
          aria-labelledby="ai-title"
          className="flex flex-col rounded-2xl bg-gradient-to-br from-[#1f55d6] to-[#14246b] p-8 text-white shadow-lg shadow-[#14246b]/20"
        >
          <span className="grid size-11 place-items-center rounded-xl bg-white/15">
            <Sparkles className="size-5" aria-hidden />
          </span>
          <h2 id="ai-title" className="mt-8 text-2xl font-semibold tracking-tight">
            Tell us what you need.
          </h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-white/80">
            Describe your form in plain language. AI will build the questions and structure for you.
          </p>
          <Link
            href="/dashboard/build"
            className="mt-8 inline-flex h-12 w-fit items-center gap-2 rounded-xl bg-white px-5 text-base font-medium text-[#14246b] transition hover:bg-white/90"
          >
            Build with AI <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>

        {/* Manual: goes straight to a new blank form */}
        <section
          aria-labelledby="manual-title"
          className="flex flex-col rounded-2xl border border-[#e3e8f0] bg-white p-8 shadow-sm"
        >
          <span className="grid size-11 place-items-center rounded-xl bg-[#e3ebfb] text-[#14246b]">
            <Pencil className="size-5" aria-hidden />
          </span>
          <h2 id="manual-title" className="mt-8 text-2xl font-semibold tracking-tight text-[#0b1437]">
            Start from scratch.
          </h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-[#5b6478]">
            Choose your fields and build your form exactly the way you want.
          </p>
          <Link
            href="/dashboard/forms/blank"
            prefetch={false}
            className="mt-8 inline-flex h-12 w-fit items-center gap-2 rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
          >
            Build manually <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>

      <Link
        href="/dashboard/forms/import"
        className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e3e8f0] bg-white px-6 py-5 shadow-sm transition hover:border-[#14246b]"
      >
        <span className="flex items-center gap-4">
          <span className="grid size-11 place-items-center rounded-xl bg-[#e3ebfb] text-[#14246b]">
            <Upload className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block text-base font-semibold text-[#0b1437]">Import a form</span>
            <span className="block text-sm text-[#5b6478]">
              Already have one on Google Forms, Typeform or Jotform? Bring it over.
            </span>
          </span>
        </span>
        <ArrowRight className="size-5 text-[#14246b]" aria-hidden />
      </Link>
    </>
  );
}