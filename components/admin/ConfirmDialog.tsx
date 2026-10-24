"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

type Props = {
  open: boolean;
  title: string;
  description?: string;
  /** User must type this word to enable the button. Leave out to skip. */
  confirmWord?: string;
  /** Show a required reason box (audit log). */
  requireReason?: boolean;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
  /** Extra content shown under the description (for example a picker). */
  children?: React.ReactNode;
};
export default function ConfirmDialog({
  open, title, description, confirmWord, requireReason = true,
  confirmLabel, danger, onConfirm, onClose, children,
}: Props) {
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const firstField = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setTyped(""); setReason(""); setError(""); setBusy(false);
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const wordOk = !confirmWord || typed === confirmWord;
  const reasonOk = !requireReason || reason.trim().length >= 5;

  async function submit() {
    setBusy(true); setError("");
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 id="confirm-title" className="font-dela text-lg text-[#14246b]">{title}</h2>
                {description && <p className="mt-2 text-sm text-[#5b6478]">{description}</p>}
        {children && <div className="mt-4">{children}</div>}
        {requireReason && (
          <div className="mt-4">
            <label htmlFor="reason" className="text-sm font-medium">Reason (saved in the audit log)</label>
            <textarea
              id="reason" rows={3} maxLength={500} value={reason}
              ref={firstField as React.RefObject<HTMLTextAreaElement>}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2 text-sm outline-none focus:border-[#2a55d4]"
            />
          </div>
        )}

        {confirmWord && (
          <div className="mt-4">
            <label htmlFor="typed" className="text-sm font-medium">
              Type <span className="font-mono font-bold">{confirmWord}</span> to confirm
            </label>
            <input
              id="typed" value={typed} autoComplete="off"
              ref={!requireReason ? (firstField as React.RefObject<HTMLInputElement>) : undefined}
              onChange={(e) => setTyped(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2 text-sm outline-none focus:border-[#2a55d4]"
            />
          </div>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-[#dc2626]">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} disabled={busy} className="rounded-lg px-4 py-2 text-sm font-medium text-[#5b6478] hover:bg-[#f6f8fc]">
            Cancel
          </button>
          <button
            onClick={() => void submit()} disabled={busy || !wordOk || !reasonOk}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${danger ? "bg-[#dc2626] hover:bg-red-700" : "bg-[#14246b] hover:bg-[#0b1437]"}`}
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}