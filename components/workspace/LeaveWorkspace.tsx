"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { leaveWorkspace } from "@/lib/workspace-client";

export default function LeaveWorkspace() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const leave = async () => {
    if (!window.confirm("Leave this workspace? You'll go back to your own workspace and lose access to this team's forms.")) return;
    setError("");
    setBusy(true);
    try {
      await leaveWorkspace();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't leave the workspace.");
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="leave-title" className="mt-12 border-t border-[#e3e8f0] pt-10">
      <h2 id="leave-title" className="text-xl font-semibold tracking-tight text-[#0b1437]">
        You&apos;re a member of this workspace
      </h2>
      <p className="mt-2 text-base text-[#5b6478]">
        Leaving takes you back to your own workspace. Your own forms are still there.
      </p>
      <button
        type="button"
        onClick={leave}
        disabled={busy}
        className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl border border-[#e3e8f0] bg-white px-4 text-sm font-medium text-red-600 shadow-sm transition hover:border-red-300 disabled:opacity-60"
      >
        <LogOut className="size-4" aria-hidden /> {busy ? "Leaving…" : "Leave this workspace"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}