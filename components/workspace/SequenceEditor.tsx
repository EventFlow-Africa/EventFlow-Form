"use client";

/*
  The email sequence editor: a confirmation email plus timed follow-ups.
  Place at: components/workspace/SequenceEditor.tsx
*/

import { useState } from "react";
import { Clock, Mail, MessageSquare, Plus, Save, Trash2 } from "lucide-react";
import { BASE_TOKENS } from "@/lib/email-tokens";
import { saveSequence, setSequenceActive } from "@/lib/workspace-client";
import type { Sequence, SequenceStep } from "@/lib/workspace-data";
import TokenInput from "./TokenInput";

const MAX_FOLLOW_UPS = 5;

type StepErrors = Partial<Record<"waitHours" | "subject" | "body", string>>;
type Message = { kind: "ok" | "error"; text: string };

const inputCls =
  "h-[50px] w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#9aa3b5] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

function validateSteps(steps: SequenceStep[]) {
  const errors: Record<string, StepErrors> = {};
  for (const s of steps) {
    const e: StepErrors = {};
    if (!s.subject.trim()) e.subject = "Add a subject.";
    if (!s.body.trim()) e.body = "Add a message.";
    const h = s.waitHours;
    if (h === undefined || !Number.isInteger(h) || h < 1 || h > 720) {
      e.waitHours = "Enter a whole number of hours from 1 to 720.";
    }
    if (Object.keys(e).length) errors[s.id] = e;
  }
  return errors;
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-base font-medium text-[#0b1437]">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function SequenceEditor({
  formId,
  formTitle,
  initial,
  emailProviderConnected,
}: {
  formId: string;
  formTitle: string;
  initial: Sequence;
  emailProviderConnected: boolean;
}) {
  const [channel, setChannel] = useState<"email" | "sms">("email");
  const [steps, setSteps] = useState<SequenceStep[]>(initial.steps);
  const [fromName, setFromName] = useState(initial.fromName ?? "");
  const [active, setActive] = useState(initial.active);
  const [errors, setErrors] = useState<Record<string, StepErrors>>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"save" | "toggle" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const followUps = steps.length;

  const update = (id: string, patch: Partial<SequenceStep>, field?: keyof StepErrors) => {
    setSteps((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    setDirty(true);
    setMessage(null);
    if (field) {
      setErrors((all) => {
        if (!all[id]?.[field]) return all;
        const next = { ...all[id] };
        delete next[field];
        return { ...all, [id]: next };
      });
    }
  };

  const addFollowUp = () => {
    if (followUps >= MAX_FOLLOW_UPS) return;
    setSteps((list) => [
      ...list,
      { id: crypto.randomUUID(), kind: "follow-up", waitHours: 24, subject: "", body: "" },
    ]);
    setDirty(true);
    setMessage(null);
  };

  const removeStep = (id: string) => {
    setSteps((list) => list.filter((s) => s.id !== id));
    setErrors((all) => {
      const { [id]: _removed, ...rest } = all;
      return rest;
    });
    setDirty(true);
    setMessage(null);
  };

  const save = async () => {
    setMessage(null);
    if (steps.length === 0) {
      setMessage({ kind: "error", text: "Add at least one email, then save." });
      return;
    }
    const found = validateSteps(steps);
    setErrors(found);
    if (Object.keys(found).length) {
      setMessage({ kind: "error", text: "Fix the highlighted fields and try again." });
      return;
    }
    setBusy("save");
    try {
      await saveSequence(formId, { trigger: "form_submitted", active, fromName: fromName.trim(), steps });
      setDirty(false);
      setMessage({ kind: "ok", text: "Sequence saved." });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't save. Please try again." });
    } finally {
      setBusy(null);
    }
  };

  const toggleActive = async () => {
    if (!emailProviderConnected || busy) return;
    if (dirty) {
      setMessage({ kind: "error", text: "Save your changes before changing activation." });
      return;
    }
    const next = !active;
    setBusy("toggle");
    setMessage(null);
    try {
      await setSequenceActive(formId, next);
      setActive(next);
      setMessage({ kind: "ok", text: next ? "Sequence activated." : "Sequence paused. Emails already scheduled were cancelled." });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't update activation." });
    } finally {
      setBusy(null);
    }
  };

  const tabCls = (on: boolean) =>
    `inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition ${
      on ? "border-[#14246b] bg-[#14246b] text-white" : "border-[#e3e8f0] bg-white text-[#0b1437] hover:border-[#14246b]"
    }`;

  return (
    <>
      <div role="tablist" aria-label="Channel" className="mt-8 flex flex-wrap gap-2">
        <button type="button" role="tab" aria-selected={channel === "email"} onClick={() => setChannel("email")} className={tabCls(channel === "email")}>
          <Mail className="size-4" aria-hidden /> Email
        </button>
        <button type="button" role="tab" aria-selected={channel === "sms"} onClick={() => setChannel("sms")} className={tabCls(channel === "sms")}>
          <MessageSquare className="size-4" aria-hidden /> SMS
          <span className={`rounded-md px-1.5 py-0.5 text-xs ${channel === "sms" ? "bg-white/20" : "bg-[#fff1cf] text-[#8a5a00]"}`}>Coming soon</span>
        </button>
      </div>

      {channel === "sms" ? (
        <section className="mt-8 max-w-xl rounded-2xl border border-[#e3e8f0] bg-white p-7">
          <MessageSquare className="size-10 text-[#2a55d4]" strokeWidth={1.5} aria-hidden />
          <h2 className="mt-5 text-xl font-semibold tracking-tight text-[#0b1437]">SMS follow-ups are coming soon.</h2>
          <p className="mt-3 text-base leading-relaxed text-[#5b6478]">
            Soon you&apos;ll be able to text the people who fill in this form, the same way you email them now: one message after
            another, each after the wait you choose. Your email sequences keep working as they are.
          </p>
        </section>
      ) : (
    <>
      {!emailProviderConnected && (
        <div className="mt-10 rounded-2xl border border-[#f0d9a0] bg-[#fff1cf] px-6 py-5">
          <p className="text-base font-semibold text-[#0b1437]">Email provider not connected</p>
          <p className="mt-1 text-base text-[#0b1437]">
            You can save your sequence and its timing now. Emails won&apos;t be sent until an email provider is connected.
          </p>
        </div>
      )}

      {/* Trigger + activation */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-[#e3e8f0] py-5">
        <p className="text-base font-medium text-[#0b1437]">
          Sent to everyone who fills in &ldquo;{formTitle}&rdquo;
        </p>
        <div className="flex items-center gap-3">
          <span id="activation-label" className="text-base text-[#0b1437]">
            {active ? "Active" : "Activation"}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-labelledby="activation-label"
            aria-describedby={!emailProviderConnected ? "activation-hint" : undefined}
            disabled={!emailProviderConnected || busy !== null}
            onClick={toggleActive}
            className={`relative h-7 w-12 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
              active ? "bg-[#14246b]" : "bg-[#d5dbe8]"
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow transition-transform ${
                active ? "translate-x-5" : ""
              }`}
            />
          </button>
        </div>
        {!emailProviderConnected && (
          <p id="activation-hint" className="w-full text-sm text-[#5b6478] sm:text-right">
            Connect an email provider to activate this sequence.
          </p>
        )}
      </div>

      {/* Sender name */}
      <div className="mt-8 max-w-xl">
        <label htmlFor="sequence-from" className="mb-2 block text-base font-medium text-[#0b1437]">
          Sender name
        </label>
        <input
          id="sequence-from"
          value={fromName}
          maxLength={60}
          placeholder="e.g. Lagos Tech Meetup"
          onChange={(ev) => {
            setFromName(ev.target.value);
            setDirty(true);
            setMessage(null);
          }}
          className={inputCls}
        />
        <p className="mt-1.5 text-xs text-[#5b6478]">
          People see this name as the sender of these emails. Leave it empty to use the sender name from the form&apos;s
          settings, or your own name. Replies go to your account email.
        </p>
      </div>

      <div className="mt-8 rounded-2xl border border-[#c9d6f5] bg-[#eaf0fd] px-6 py-5">
        <p className="text-base font-semibold text-[#0b1437]">How this works with the confirmation email</p>
        <p className="mt-1 text-base text-[#0b1437]">
          The confirmation email people get as soon as they submit is set in this form&apos;s Settings (After submit). The
          emails below are the follow-ups that come after it, one by one, each after the wait you choose.
        </p>
      </div>

      {/* Steps */}
      <ol className="mt-8 space-y-10">
        {steps.map((step, i) => {
          const e = errors[step.id] ?? {};
          const Icon = Clock;
          return (
            <li key={step.id} className="border-l-[3px] border-[#2a55d4] pl-7">
              <div className="flex items-center justify-between gap-4">
                <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight text-[#0b1437]">
                  <Icon className="size-5" aria-hidden />
                  Email {i + 1}
                </h2>
                <button
                  type="button"
                  onClick={() => removeStep(step.id)}
                  aria-label={`Remove email ${i + 1}`}
                  className="grid size-9 place-items-center rounded-lg text-[#0b1437] transition hover:bg-white hover:text-red-600"
                >
                  <Trash2 className="size-5" />
                </button>
              </div>

              <div className="mt-6 space-y-6">
                <Field id={`${step.id}-wait`} label={i === 0 ? "Send this many hours after the form is submitted" : "Send this many hours after the previous email"} error={e.waitHours}>
                  <input
                    id={`${step.id}-wait`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={720}
                    step={1}
                    value={step.waitHours ?? ""}
                    aria-invalid={!!e.waitHours}
                    aria-describedby={e.waitHours ? `${step.id}-wait-error` : undefined}
                    onChange={(ev) =>
                      update(
                        step.id,
                        { waitHours: ev.target.value === "" ? undefined : Number(ev.target.value) },
                        "waitHours",
                      )
                    }
                    className={inputCls}
                  />
                </Field>

                <Field id={`${step.id}-subject`} label="Email subject" error={e.subject}>
                  <TokenInput
                    id={`${step.id}-subject`}
                    value={step.subject}
                    invalid={!!e.subject}
                    describedBy={e.subject ? `${step.id}-subject-error` : undefined}
                    onChange={(v) => update(step.id, { subject: v }, "subject")}
                    tokens={BASE_TOKENS}
                  />
                </Field>

                <Field id={`${step.id}-body`} label="Message" error={e.body}>
                  <TokenInput
                    id={`${step.id}-body`}
                    multiline
                    value={step.body}
                    invalid={!!e.body}
                    describedBy={e.body ? `${step.id}-body-error` : undefined}
                    onChange={(v) => update(step.id, { body: v }, "body")}
                    tokens={BASE_TOKENS}
                  />
                  <p className="mt-1.5 text-xs text-[#5b6478]">
                    Click a button to add the person&apos;s own name or the form&apos;s title where your cursor is.
                  </p>
                </Field>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Actions */}
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={addFollowUp}
          disabled={followUps >= MAX_FOLLOW_UPS}
          className="inline-flex h-[50px] items-center gap-2.5 rounded-xl border border-[#e3e8f0] bg-white px-5 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="size-5" aria-hidden /> Add email
        </button>
        <button
          type="button"
          onClick={save}
          disabled={busy !== null}
          className="inline-flex h-[50px] items-center gap-2.5 rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          <Save className="size-5" aria-hidden /> {busy === "save" ? "Saving…" : "Save sequence"}
        </button>
        {dirty && !message && <span className="text-sm text-[#5b6478]">Unsaved changes</span>}
      </div>

      <div aria-live="polite" className="mt-4 min-h-6">
        {message && (
          <p className={`text-sm font-medium ${message.kind === "ok" ? "text-emerald-700" : "text-red-600"}`}>
            {message.text}
          </p>
        )}
      </div>
    </>
      )}
    </>
  );
}