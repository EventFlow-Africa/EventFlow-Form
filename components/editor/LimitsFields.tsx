"use client";

import { useState } from "react";
import { CLOSED_LABEL, closedReason, toLocalInput } from "@/lib/availability";
import { useFormEditor } from "./FormProvider";
import { Labeled, Switch, inputClass } from "./ui";

export function LimitsFields({ count, now }: { count: number; now: number }) {
  const { form, update } = useFormEditor();
  const limit = form.responseLimit ?? 0;
  const [limitText, setLimitText] = useState(String(limit || 100));
  const reason = now ? closedReason(form, count, now) : null;
  const closedByRule = reason === "limit" || reason === "date";
  const datePassed = !!form.closesAt && now > 0 && Date.parse(form.closesAt) <= now;

  return (
    <>
      {closedByRule && (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This form is closed right now because {CLOSED_LABEL[reason]}.
        </p>
      )}

      <Switch
        label="Limit the number of responses"
        checked={limit > 0}
        onChange={(on) => {
          update({ responseLimit: on ? 100 : null });
          setLimitText("100");
        }}
      />
      {limit > 0 && (
        <Labeled
          label="Close the form after this many responses"
          hint={`${count} of ${limit} responses so far.${count >= limit ? " The limit is reached, so the form is closed." : ""}`}
        >
          <input
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            className={inputClass}
            value={limitText}
            onChange={(e) => {
              setLimitText(e.target.value);
              const n = Math.floor(Number(e.target.value));
              if (Number.isFinite(n) && n >= 1) update({ responseLimit: n });
            }}
            onBlur={() => setLimitText(String(form.responseLimit ?? 100))}
          />
        </Labeled>
      )}

      <Switch
        label="Close on a date"
        checked={!!form.closesAt}
        onChange={(on) => {
          if (!on) return update({ closesAt: null });
          const d = new Date(Date.now() + 7 * 86_400_000);
          d.setHours(23, 59, 0, 0);
          update({ closesAt: toLocalInput(d) });
        }}
      />
      {form.closesAt && (
        <Labeled
          label="Stop accepting responses at"
          hint={datePassed ? "That time has passed, so the form is closed." : "Uses your device's time zone."}
        >
          <input
            type="datetime-local"
            className={inputClass}
            value={form.closesAt}
            onChange={(e) => update({ closesAt: e.target.value || null })}
          />
        </Labeled>
      )}
      <p className="text-xs text-ink/60">
        When a rule closes the form, people who open the link see your closed-form message.
      </p>
    </>
  );
}