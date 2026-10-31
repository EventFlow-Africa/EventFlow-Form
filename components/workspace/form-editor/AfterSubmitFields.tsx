"use client";

/* Used in two places (Edit → After submit, and the Settings tab), so they always stay in sync. */

import { ArrowRight, GitBranch, MessageSquare } from "lucide-react";
import { tokensForFields } from "@/lib/email-tokens";
import { isWebUrl, optionsFor, type AfterSubmit, type ConfirmationEmail, type FormDoc } from "@/lib/form-types";
import type { Capabilities } from "@/lib/plans";
import TokenInput from "../TokenInput";
import { SelectBox, Switch, TextArea, TextInput, UpgradeNote } from "./controls";

type Props = {
  form: FormDoc;
  update: (fn: (f: FormDoc) => FormDoc) => void;
  caps: Capabilities;
  emailProviderConnected: boolean;
};

export default function AfterSubmitFields({ form, update, caps, emailProviderConnected }: Props) {
  const a = form.afterSubmit;
  const setA = (patch: Partial<AfterSubmit>) => update((f) => ({ ...f, afterSubmit: { ...f.afterSubmit, ...patch } }));
  const setEmail = (patch: Partial<ConfirmationEmail>) =>
    update((f) => ({ ...f, confirmationEmail: { ...f.confirmationEmail, ...patch } }));

  const choiceFields = form.fields.filter((f) => f.type === "single" || f.type === "dropdown" || f.type === "yesno");
  const picked = choiceFields.find((f) => f.id === a.conditionalFieldId);
  const hasEmailQuestion = form.fields.some((f) => f.type === "email");

  const modes: { id: AfterSubmit["mode"]; label: string; icon: typeof ArrowRight; allowed: boolean; plan: string }[] = [
    { id: "message", label: "Show a thank-you message", icon: MessageSquare, allowed: true, plan: "" },
    { id: "redirect", label: "Redirect to a URL", icon: ArrowRight, allowed: caps.redirects, plan: "Builder" },
    { id: "conditional", label: "Redirect based on an answer", icon: GitBranch, allowed: caps.conditionalRedirects, plan: "Creator" },
  ];

  const ruleUrl = (option: string) => a.rules.find((r) => r.option === option)?.url ?? "";
  const setRule = (option: string, url: string) =>
    setA({ rules: [...a.rules.filter((r) => r.option !== option), { option, url }] });

  return (
    <div className="space-y-6">
      <div role="radiogroup" aria-label="What happens after someone submits" className="space-y-2">
        {modes.map((m) => {
          const on = a.mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!m.allowed}
              onClick={() => setA({ mode: m.id })}
              className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-[15px] transition disabled:cursor-not-allowed disabled:opacity-60 ${
                on
                  ? "border-[#2a55d4] bg-[#e3ebfb] text-[#14246b]"
                  : "border-[#e3e8f0] bg-white text-[#0b1437] hover:border-[#14246b] disabled:hover:border-[#e3e8f0]"
              }`}
            >
              <m.icon className="size-5 shrink-0" aria-hidden />
              <span className="flex-1">{m.label}</span>
              {!m.allowed && (
                <span className="rounded-md bg-[#edf1f8] px-2 py-0.5 text-xs text-[#5b6478]">{m.plan}+</span>
              )}
            </button>
          );
        })}
      </div>
      {!caps.redirects && <UpgradeNote plan="Builder" />}

      {a.mode === "message" && (
        <>
          <TextInput label="Heading" value={a.heading} onChange={(e) => setA({ heading: e.target.value })} />
          <TextArea
            label="Confirmation message"
            value={a.message}
            onChange={(e) => setA({ message: e.target.value })}
          />
          <TextInput
            label="Next step (optional)"
            placeholder="e.g. Check your inbox for a confirmation email."
            value={a.nextStep}
            onChange={(e) => setA({ nextStep: e.target.value })}
          />
        </>
      )}

      {a.mode === "redirect" && (
        <TextInput
          label="Redirect link"
          type="url"
          placeholder="https://yourbrand.com/thanks"
          value={a.redirectUrl}
          error={a.redirectUrl && !isWebUrl(a.redirectUrl) ? "Enter a link starting with https://" : undefined}
          hint="People are sent here as soon as they submit."
          onChange={(e) => setA({ redirectUrl: e.target.value })}
        />
      )}

      {a.mode === "conditional" && (
        <>
          {choiceFields.length === 0 ? (
            <p className="rounded-xl bg-[#fff1cf] px-4 py-3 text-sm text-[#0b1437]">
              Add a Single choice, Dropdown or Yes / No question first. Its answer decides where people go.
            </p>
          ) : (
            <SelectBox
              label="Which question decides?"
              value={a.conditionalFieldId}
              onChange={(e) => setA({ conditionalFieldId: e.target.value, rules: [] })}
            >
              <option value="">Choose a question</option>
              {choiceFields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label || "Untitled question"}
                </option>
              ))}
            </SelectBox>
          )}

          {picked && (
            <>
              {optionsFor(picked).map((o) => (
                <TextInput
                  key={o}
                  label={`If they answer “${o}”, send them to`}
                  type="url"
                  placeholder="https://…"
                  value={ruleUrl(o)}
                  error={ruleUrl(o) && !isWebUrl(ruleUrl(o)) ? "Enter a link starting with https://" : undefined}
                  onChange={(e) => setRule(o, e.target.value)}
                />
              ))}
              <TextInput
                label="Everyone else goes to (optional)"
                type="url"
                placeholder="https://…"
                value={a.fallbackUrl}
                error={a.fallbackUrl && !isWebUrl(a.fallbackUrl) ? "Enter a link starting with https://" : undefined}
                onChange={(e) => setA({ fallbackUrl: e.target.value })}
              />
            </>
          )}
        </>
      )}

      {/* Confirmation email */}
      <div className="space-y-4 border-t border-[#e3e8f0] pt-6">
        <h3 className="text-lg font-semibold tracking-tight text-[#0b1437]">Respondent confirmation email</h3>

        {!caps.confirmationEmail ? (
          <UpgradeNote plan="Builder" />
        ) : (
          <>
            {!emailProviderConnected && (
              <p className="rounded-xl bg-[#fff1cf] px-4 py-3 text-sm text-[#0b1437]">
                Email provider not connected. This saves a draft only; no confirmation email is sent.
              </p>
            )}
            <Switch
              label={emailProviderConnected ? "Send a confirmation email" : "Save email draft"}
              checked={form.confirmationEmail.enabled}
              onChange={(v) => setEmail({ enabled: v })}
              hint={
                !hasEmailQuestion
                  ? "Add an Email question so we know where to send it."
                  : undefined
              }
            />
            <TextInput
              label="Sender name"
              maxLength={60}
              placeholder="e.g. Lagos Tech Meetup"
              value={form.confirmationEmail.fromName ?? ""}
              onChange={(e) => setEmail({ fromName: e.target.value })}
              hint="This is the name people see as the sender. Leave it empty to use your own name. Replies go to your account email."
            />
            <TokenInput
              id="confirmation-subject"
              label="Email subject"
              value={form.confirmationEmail.subject}
              onChange={(v) => setEmail({ subject: v })}
              tokens={tokensForFields(form.fields)}
            />
            <TokenInput
              id="confirmation-message"
              label="Email message"
              multiline
              value={form.confirmationEmail.message}
              onChange={(v) => setEmail({ message: v })}
              tokens={tokensForFields(form.fields)}
            />
            <p className="text-xs text-[#5b6478]">
              Click a button to add that person&apos;s own answer where your cursor is. Each person receives their own details.
            </p>
          </>
        )}
      </div>
    </div>
  );
}