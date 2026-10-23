"use client";

import { useRef } from "react";
import FormRenderer from "@/components/forms/FormRenderer";
import TurnstileWidget, { captchaEnabled, type TurnstileHandle } from "@/components/forms/TurnstileWidget";
import type { Answers, FormDoc } from "@/lib/form-types";

export default function PublicForm({ form, branding }: { form: FormDoc; branding: boolean }) {
  const token = useRef("");
  const widget = useRef<TurnstileHandle>(null);

  const submit = async (answers: Answers, extra?: { website?: string }) => {
    if (captchaEnabled && !token.current) {
      throw new Error("Please complete the security check, then send again.");
    }

    let res: Response;
    try {
      res = await fetch(`/api/public/forms/${encodeURIComponent(form.slug)}/responses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, website: extra?.website ?? "", turnstileToken: token.current }),
      });
    } finally {
      // A security token works only once, so get a fresh one after every attempt.
      widget.current?.reset();
    }

    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error ?? "Couldn't send your response. Please try again.");
    }
  };

  return (
    <>
      <FormRenderer form={form} branding={branding} onSubmit={submit} />
      {/* Shows nothing unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is set */}
      <div className="mx-auto flex max-w-2xl justify-center px-4">
        <TurnstileWidget ref={widget} onToken={(t) => (token.current = t)} />
      </div>
    </>
  );
}