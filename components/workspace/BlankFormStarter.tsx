"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBlankForm } from "@/lib/workspace-client";

export default function BlankFormStarter() {
  const router = useRouter();
  const started = useRef(false); // stops the form being created twice
  const [error, setError] = useState("");

  const create = useCallback(async () => {
    setError("");
    try {
      const { id } = await createBlankForm();
      // replace (not push), so the Back button doesn't return here and create another form
      router.replace(`/dashboard/forms/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the form. Please try again.");
    }
  }, [router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void create();
  }, [create]);

  if (error) {
    return (
      <div role="alert" className="mx-auto mt-24 max-w-md text-center">
        <h1 className="text-xl font-semibold text-[#0b1437]">We couldn&apos;t create your form</h1>
        <p className="mt-3 text-base text-[#5b6478]">{error}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => void create()}
            className="inline-flex h-11 items-center rounded-xl bg-[#14246b] px-5 text-sm font-medium text-white shadow-md transition hover:bg-[#0b1437]"
          >
            Try again
          </button>
          <Link
            href="/dashboard/forms"
            className="inline-flex h-11 items-center rounded-xl border border-[#e3e8f0] bg-white px-5 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
          >
            Go to all forms
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div role="status" className="mx-auto mt-24 max-w-md text-center">
      <p className="text-lg font-medium text-[#0b1437]">Creating your form…</p>
      <p className="mt-2 text-sm text-[#5b6478]">You&apos;ll be taken to the editor in a moment.</p>
    </div>
  );
}