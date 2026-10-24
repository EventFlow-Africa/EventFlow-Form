"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import Logo from "@/components/Logo";

export default function AdminAcceptView({
  hasToken, onAccept,
}: { hasToken: boolean; onAccept: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setBusy(true); setError("");
    try {
      await onAccept();
      window.location.href = "/admin";
    } catch (e) {
      setError(e instanceof Error ? e.message : "This invitation can't be used.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#081030] px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-xl">
        <div className="flex flex-col items-center">
          <Logo href={null} />
          <span className="mt-3 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#0b1437]">ADMIN</span>
        </div>
        <h1 className="mt-6 font-dela text-xl text-[#14246b]">Admin invitation</h1>
        {hasToken ? (
          <>
            <p className="mt-3 text-sm text-[#5b6478]">
              You've been invited to help manage EventFlow Forms. You must be signed in with the email the invitation was sent to.
            </p>
            {error && <p role="alert" className="mt-4 text-sm text-[#dc2626]">{error}</p>}
            <button
              onClick={() => void accept()} disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#14246b] py-2.5 text-sm font-semibold text-white hover:bg-[#0b1437] disabled:opacity-60"
            >
              {busy && <Loader2 size={16} className="animate-spin" />} Accept invitation
            </button>
          </>
        ) : (
          <p className="mt-3 text-sm text-[#5b6478]">This invitation link is missing its token. Ask for a new one.</p>
        )}
      </div>
    </div>
  );
}