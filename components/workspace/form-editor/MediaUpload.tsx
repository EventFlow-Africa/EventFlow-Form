"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import type { MediaKind } from "@/lib/form-types";
import { prepareMedia } from "@/lib/image-resize";
import { removeFormMedia, uploadFormMedia } from "@/lib/workspace-client";
import { buttonOutline } from "./controls";

export default function MediaUpload({
  formId,
  kind,
  label,
  hint,
  value,
  disabled,
  onChange,
}: {
  formId: string;
  kind: MediaKind;
  label: string;
  hint: string;
  value: string;
  disabled?: boolean;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so choosing the same file again still works
    if (!file) return;

    setError("");
    setBusy(true);
    try {
      const blob = await prepareMedia(file, kind); // checks the 2 MB limit and shrinks the image
      const { url } = await uploadFormMedia(formId, kind, blob);
      onChange(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't upload that image.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setError("");
    setBusy(true);
    try {
      await removeFormMedia(formId, kind);
      onChange("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't remove the image.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-[#0b1437]">{label}</p>

      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt={`${label} preview`}
          className="mb-3 max-h-24 max-w-full rounded-lg border border-[#e3e8f0] bg-[#f7f9fd] object-contain"
        />
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Choose ${label.toLowerCase()}`}
        onChange={pick}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={disabled || busy} onClick={() => inputRef.current?.click()} className={buttonOutline}>
          <ImagePlus className="size-4" aria-hidden /> {busy ? "Working…" : value ? "Replace image" : "Upload image"}
        </button>
        {value && (
          <button
            type="button"
            disabled={disabled || busy}
            onClick={remove}
            className="inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[#5b6478] transition hover:text-red-600 disabled:opacity-50"
          >
            <Trash2 className="size-4" aria-hidden /> Remove
          </button>
        )}
      </div>

      <p className="mt-1.5 text-xs text-[#5b6478]">{hint} PNG, JPG or WebP, up to 2 MB.</p>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}