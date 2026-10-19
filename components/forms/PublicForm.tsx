"use client";

import FormRenderer from "@/components/forms/FormRenderer";
import type { Answers, FormDoc } from "@/lib/form-types";

export default function PublicForm({ form, branding }: { form: FormDoc; branding: boolean }) {
  const submit = async (answers: Answers, extra?: { website?: string }) => {
    const res = await fetch(`/api/public/forms/${encodeURIComponent(form.slug)}/responses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, website: extra?.website ?? "" }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error ?? "Couldn't send your response. Please try again.");
    }
  };

  return <FormRenderer form={form} branding={branding} onSubmit={submit} />;
}