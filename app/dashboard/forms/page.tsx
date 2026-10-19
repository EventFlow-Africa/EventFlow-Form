import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LayoutTemplate, Plus } from "lucide-react";
import FormsList from "@/components/workspace/FormsList";
import { getForms } from "@/lib/workspace-data";

export const metadata: Metadata = { title: "Forms | EventFlow Forms" };

async function FormsContent() {
  const data = await getForms();

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">Forms</h1>
          <p className="mt-3 max-w-xl text-lg text-[#5b6478]">
            Create forms, collect responses, and turn submissions into your next opportunity.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/dashboard/templates"
            className="inline-flex h-[50px] items-center gap-2.5 rounded-xl border border-[#e3e8f0] bg-white px-5 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
          >
            <LayoutTemplate className="size-5" aria-hidden /> Explore templates
          </Link>
          <Link
            href="/dashboard/forms/new"
            className="inline-flex h-[50px] items-center gap-2.5 rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437]"
          >
            <Plus className="size-5" aria-hidden /> Create a form
          </Link>
        </div>
      </div>

      <FormsList initial={data.forms} responsesLast7Days={data.responsesLast7Days} />
    </>
  );
}

export default function FormsPage() {
  return (
    <Suspense fallback={null}>
      <FormsContent />
    </Suspense>
  );
}