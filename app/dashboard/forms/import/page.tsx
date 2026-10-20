import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ImportForm from "@/components/workspace/ImportForm";

export const metadata: Metadata = { title: "Import a form | EventFlow Forms" };

export default function ImportPage() {
  return (
    <div className="max-w-3xl">
      <Link
        href="/dashboard/forms/new"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#5b6478] transition hover:text-[#0b1437]"
      >
        <ArrowLeft className="size-4" aria-hidden /> Create a form
      </Link>

      <h1 className="font-dela mt-5 text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">Import a form</h1>
      <p className="mt-3 text-lg text-[#5b6478]">
        Already have a form on Google Forms, Typeform, Jotform or somewhere else? Bring it over in a few clicks.
      </p>

      <ImportForm />
    </div>
  );
}