"use client";

/*
  Pieces shared by the signup and login forms.
  Place at: components/auth/AuthParts.tsx
*/

import { useSearchParams } from "next/navigation";
import { getTemplate } from "@/lib/templates";
import type { Provider } from "@/lib/auth-client";

const PLAN_NAMES: Record<string, string> = {
  free: "Free",
  builder: "Builder",
  creator: "Creator",
  influencer: "Influencer",
};

/** Reads ?template, ?plan and ?billing so they survive signup <-> login and reach the workspace. */
export function useAuthContext() {
  const params = useSearchParams();
  const templateId = params.get("template");
  const planId = params.get("plan");
  const billing = params.get("billing");

  const template = templateId ? getTemplate(templateId) : undefined;
  const planName = planId ? PLAN_NAMES[planId] : undefined;

  const carry = new URLSearchParams();
  if (template) carry.set("template", template.id);
  if (planId && planName) {
    carry.set("plan", planId);
    if (billing) carry.set("billing", billing);
  }
  const qs = carry.toString() ? `?${carry.toString()}` : "";

  return { template, planName, billing, qs };
}

const inputCls =
  "h-12 w-full rounded-lg border border-[#e3e8f0] bg-white px-4 text-sm text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#9aa3b5] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

export function Field({
  id,
  label,
  error,
  action,
  ...props
}: {
  id: string;
  label: string;
  error?: string;
  /** Optional element on the right of the label, e.g. "Forgot password?" */
  action?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-[#0b1437]">
          {label}
        </label>
        {action}
      </div>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={inputCls}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function SocialButtons({ busy, onProvider }: { busy: boolean; onProvider: (p: Provider) => void }) {
  return (
    <>
      <div className="mt-10">
        <button
          type="button"
          disabled={busy}
          onClick={() => onProvider("google")}
          className="flex h-12 w-full items-center justify-center rounded-lg border border-[#e3e8f0] bg-white text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
        >
          Continue with Google
        </button>
      </div>
      <p className="my-6 text-center text-xs text-[#5b6478]">or continue with email</p>
    </>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
      {message}
    </p>
  );
}