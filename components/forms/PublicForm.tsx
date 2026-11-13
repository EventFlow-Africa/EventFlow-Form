"use client";

import { useEffect, useRef } from "react";
import FormRenderer from "@/components/forms/FormRenderer";
import TurnstileWidget, { captchaEnabled, type TurnstileHandle } from "@/components/forms/TurnstileWidget";
import type { Answers, FormDoc } from "@/lib/form-types";

export default function PublicForm({ form, branding }: { form: FormDoc; branding: boolean }) {
  const token = useRef("");
  const widget = useRef<TurnstileHandle>(null);

  // When this form is shown inside another website (the JavaScript embed), tell that page how tall it is
  // so it can resize the frame and avoid a scrollbar. Only a number is sent.
  useEffect(() => {
    if (window.parent === window) return;
    const main = document.querySelector("main");
    const box = main?.firstElementChild;
    if (!main || !box) return;

    const send = () => {
      const cs = getComputedStyle(main);
      const height = Math.ceil(box.getBoundingClientRect().height + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom));
      window.parent.postMessage({ type: "eventflow:height", height }, "*");
    };
    const observer = new ResizeObserver(send);
    observer.observe(box);
    send();
    return () => observer.disconnect();
  }, []);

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
      const err = new Error(data?.error ?? "Couldn't send your response. Please try again.");
      // 409 = this person has already responded (the form allows one response per person).
      if (res.status === 409) (err as Error & { code?: string }).code = "already";
      throw err;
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