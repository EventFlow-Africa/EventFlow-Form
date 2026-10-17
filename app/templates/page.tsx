/*
  Place at: app/templates/page.tsx
*/

import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import TemplateGallery from "@/components/templates/TemplateGallery";
import { TEMPLATES } from "@/lib/templates";

export const metadata: Metadata = {
  title: "Templates | EventFlow Forms",
  description: "Pick a proven form design and go live in minutes.",
};

export default function TemplatesPage() {
  return (
    <>
      <Navbar />
      <main className="bg-[#f6f8fc]">
        <div className="mx-auto max-w-6xl px-5 pb-24 pt-12">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2a55d4]">
            The template collection
          </p>
          <h1 className="font-dela mt-3 text-3xl font-normal text-[#0b1437] sm:text-4xl">
            A form for your next big idea.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#5b6478]">
            For the people you bring together, the ideas you launch and the opportunities you create.
          </p>

          <div className="mt-8">
            <TemplateGallery templates={TEMPLATES} />
          </div>
        </div>
      </main>
    </>
  );
}