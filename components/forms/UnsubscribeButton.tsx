"use client";

import { useState } from "react";

export default function UnsubscribeButton({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  const run = async () => {
    setState("busy");
    try {
      const res = await fetch(`/api/unsubscribe/${encodeURIComponent(token)}`, { method: "POST" });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <div role="status">
        <h1 className="text-2xl font-semibold text-[#0b1437]">You&apos;re unsubscribed</h1>
        <p className="mt-3 text-base text-[#5b6478]">You won&apos;t get any more emails from this sender.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#0b1437]">Unsubscribe from these emails?</h1>
      <p className="mt-3 text-base text-[#5b6478]">You&apos;ll stop receiving follow-ups from this sender.</p>
      <button
        type="button"
        onClick={run}
        disabled={state === "busy"}
        className="mt-6 inline-flex h-12 items-center rounded-xl bg-[#14246b] px-6 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
      >
        {state === "busy" ? "Unsubscribing…" : "Unsubscribe"}
      </button>
      {state === "error" && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          This link isn&apos;t valid, or something went wrong. Please try again.
        </p>
      )}
    </div>
  );
}