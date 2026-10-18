"use client";

import { useId } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

const fieldBase =
  "w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-[15px] text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#9aa3b5] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10 disabled:cursor-not-allowed disabled:bg-[#f3f5fa] disabled:text-[#8a93a6]";

type Common = { label: string; hint?: string; error?: string };

function Wrap({ id, label, hint, error, children }: Common & { id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-[#0b1437]">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-[#5b6478]">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, hint?: string, error?: string) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

export function TextInput({
  label,
  hint,
  error,
  className = "",
  ...props
}: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, hint, error)}
        className={`h-12 ${fieldBase} ${className}`}
        {...props}
      />
    </Wrap>
  );
}

export function TextArea({
  label,
  hint,
  error,
  rows = 3,
  ...props
}: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, hint, error)}
        className={`resize-y py-3 ${fieldBase}`}
        {...props}
      />
    </Wrap>
  );
}

export function SelectBox({
  label,
  hint,
  error,
  children,
  ...props
}: Common & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select id={id} className={`h-12 appearance-none pr-10 ${fieldBase}`} {...props}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#5b6478]" />
      </div>
    </Wrap>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-[#e3e8f0] bg-white px-4 py-3 shadow-sm">
        <span id={`${id}-label`} className="text-[15px] text-[#0b1437]">
          {label}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={`${id}-label`}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
            checked ? "bg-[#14246b]" : "bg-[#d5dbe8]"
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow transition-transform ${
              checked ? "translate-x-5" : ""
            }`}
          />
        </button>
      </div>
      {hint && <p className="mt-1.5 text-xs text-[#5b6478]">{hint}</p>}
    </div>
  );
}

export function UpgradeNote({ plan }: { plan: string }) {
  return (
    <p className="text-xs text-[#5b6478]">
      Available on {plan} and above.{" "}
      <Link href="/dashboard/billing" className="font-medium text-[#14246b] underline">
        See plans
      </Link>
    </p>
  );
}

export const buttonOutline =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#e3e8f0] bg-white px-4 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:cursor-not-allowed disabled:opacity-50";
export const buttonPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#14246b] px-4 text-sm font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:cursor-not-allowed disabled:opacity-60";