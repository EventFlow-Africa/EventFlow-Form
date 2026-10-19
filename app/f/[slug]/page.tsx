import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicForm from "@/components/forms/PublicForm";
import { getPublicForm } from "@/lib/forms-store";

export const metadata: Metadata = {
  title: "Form | EventFlow Forms",
  robots: { index: false },
};

async function FormContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublicForm(slug);
  if (!data) notFound();

  const { form, branding } = data;

  // A draft (or unpublished) form shows its closed message instead of questions.
  if (form.status !== "published") {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-xl shadow-black/5 ring-1 ring-black/5 sm:p-12">
        <h1 className="text-2xl font-semibold text-[#0b1437]">{form.title || "This form"}</h1>
        <p className="mt-4 text-base text-[#5b6478]">{form.closedMessage}</p>
        <p className="mt-8 text-sm text-[#5b6478]">Powered by EventFlow Forms</p>
      </div>
    );
  }

  return <PublicForm form={form} branding={branding} />;
}

export default function PublicFormPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <main className="min-h-screen bg-[#f6f8fc] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-[44rem]">
        <Suspense fallback={null}>
          <FormContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}