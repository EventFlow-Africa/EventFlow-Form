"use client";

/*
  Shared building blocks for rendering any template as a form.
  Place at: components/templates/FormParts.tsx
*/

import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import type { TField, Template } from "@/lib/templates";

export type Value = string | string[];

export const SZ = {
  compact: {
    label: "mb-1 text-[9px]",
    input: "h-7 rounded-md px-2 text-[9px]",
    area: "h-12 rounded-md px-2 py-1.5 text-[9px]",
    pill: "px-2 py-1 text-[8px]",
    err: "text-[8px]",
  },
  full: {
    label: "mb-1.5 text-sm",
    input: "h-11 rounded-lg px-3 text-sm",
    area: "min-h-24 rounded-lg px-3 py-2.5 text-sm",
    pill: "px-3.5 py-2 text-sm",
    err: "text-xs",
  },
};

/** "Use template" renders as a button when `onUse` is given (workspace), otherwise as a link. */
export function UseTemplate({
  t,
  onUse,
  href,
  className,
  children,
}: {
  t: Template;
  onUse?: (t: Template) => void;
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  if (onUse) {
    return (
      <button type="button" onClick={() => onUse(t)} className={className}>
        {children}
      </button>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function Control({
  f,
  t,
  compact,
  value,
  error,
  onChange,
}: {
  f: TField;
  t: Template;
  compact?: boolean;
  value?: Value;
  error?: boolean;
  onChange?: (v: Value) => void;
}) {
  const th = t.theme;
  const z = compact ? SZ.compact : SZ.full;
  const id = `f-${t.id}-${f.id}`;
  const isGroup = f.kind === "scale" || f.kind === "chips" || f.kind === "yesno";
  const opts = f.kind === "yesno" ? ["Yes", "No"] : f.options ?? [];
  const ring = error ? "ring-1 ring-red-500" : "focus:ring-2 focus:ring-[#2a55d4]/30";
  const inputCls = `w-full border outline-none transition ${th.input} ${z.input} ${ring}`;
  const labelCls = `block font-semibold ${th.label} ${z.label}`;
  const labelText = (
    <>
      {f.label}
      {f.required && <span className="ml-0.5 text-red-500">*</span>}
    </>
  );

  /* static look-alike for thumbnails */
  if (compact) {
    return (
      <div>
        <p className={labelCls}>{labelText}</p>
        {isGroup ? (
          <div className="flex flex-wrap gap-1">
            {opts.map((o) => (
              <span key={o} className={`rounded-md border ${th.pill} ${z.pill}`}>
                {o}
              </span>
            ))}
          </div>
        ) : (
          <div className={`flex items-center justify-between border ${th.input} ${z.input} ${th.placeholder}`}>
            <span>{f.kind === "select" ? "Select an option" : f.placeholder ?? "Your answer"}</span>
            {f.kind === "select" && <ChevronDown className="size-2.5" />}
          </div>
        )}
      </div>
    );
  }

  let control: React.ReactNode;
  if (f.kind === "textarea") {
    control = (
      <textarea
        id={id}
        value={(value as string) ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        aria-invalid={error}
        placeholder={f.placeholder ?? "Your answer"}
        className={`w-full border outline-none transition ${th.input} ${z.area} ${ring}`}
      />
    );
  } else if (f.kind === "select") {
    control = (
      <select
        id={id}
        value={(value as string) ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        aria-invalid={error}
        className={inputCls}
      >
        <option value="">Select an option</option>
        {opts.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  } else if (isGroup) {
    const multi = f.kind === "chips";
    const selected = multi ? ((value as string[]) ?? []) : [(value as string) ?? ""];
    control = (
      <div role="group" aria-label={f.label} className="flex flex-wrap gap-2">
        {opts.map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() =>
                onChange?.(multi ? (on ? selected.filter((s) => s !== o) : [...selected, o]) : o)
              }
              className={`rounded-lg border font-medium transition ${z.pill} ${on ? th.pillOn : th.pill}`}
            >
              {o}
            </button>
          );
        })}
      </div>
    );
  } else {
    control = (
      <input
        id={id}
        type={f.kind}
        value={(value as string) ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        aria-invalid={error}
        placeholder={f.placeholder ?? "Your answer"}
        className={inputCls}
      />
    );
  }

  return (
    <div>
      {isGroup ? (
        <p className={labelCls}>{labelText}</p>
      ) : (
        <label htmlFor={id} className={labelCls}>
          {labelText}
        </label>
      )}
      {control}
      {error && (
        <p role="alert" className={`mt-1 text-red-500 ${z.err}`}>
          This field is required.
        </p>
      )}
    </div>
  );
}

export function FormHeader({ t, compact }: { t: Template; compact?: boolean }) {
  return (
    <>
      {t.cover && (
        <div
          aria-hidden
          className={`bg-cover bg-center ${compact ? "h-14" : "h-36"}`}
          style={{ backgroundImage: `url(${t.cover})` }}
        />
      )}
      <div className={`${t.theme.header} ${compact ? "px-3.5 py-3" : "px-8 py-9"}`}>
        {t.showLogo && (
          <div className={`flex items-center gap-1.5 ${compact ? "mb-2" : "mb-4"}`}>
            <span className={`grid place-items-center rounded-md bg-[#14246b] ${compact ? "size-4" : "size-7"}`}>
              <span className="flex flex-col gap-[2px]">
                <span className={`block rounded bg-white ${compact ? "h-[1px] w-2" : "h-[2px] w-3"}`} />
                <span className={`block rounded bg-white ${compact ? "h-[1px] w-1.5" : "h-[2px] w-2"}`} />
              </span>
            </span>
            <span className="leading-none">
              <span className={`block font-semibold ${compact ? "text-[8px]" : "text-sm"}`}>EventFlow</span>
              <span className={`block opacity-60 ${compact ? "text-[5px]" : "text-[10px]"}`}>Forms</span>
            </span>
          </div>
        )}
        <p
          className={`flex items-center gap-1 font-semibold uppercase tracking-wider opacity-80 ${
            compact ? "text-[7px]" : "text-[11px]"
          }`}
        >
          <ArrowUpRight className={compact ? "size-2" : "size-3"} aria-hidden /> {t.kicker}
        </p>
        {t.tagline && (
          <p
            className={`font-bold uppercase tracking-wider opacity-70 ${
              compact ? "mt-1.5 text-[6px]" : "mt-3 text-[10px]"
            }`}
          >
            {t.tagline}
          </p>
        )}
        <h4 className={`font-semibold tracking-tight ${compact ? "mt-1 text-lg leading-tight" : "mt-2 text-3xl"}`}>
          {t.title}
        </h4>
        <p className={`opacity-80 ${compact ? "mt-1 text-[9px]" : "mt-2 text-sm"}`}>{t.subtitle}</p>
      </div>
    </>
  );
}