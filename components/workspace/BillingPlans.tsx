"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { ANNUAL_DISCOUNT, FORMS_CEILING, PLANS, getPlan, naira, priceFor, type Plan } from "@/lib/plans";
import { cancelScheduledChange, scheduleDowngrade, startUpgrade, verifyPayment } from "@/lib/workspace-client";
import type { BillingData } from "@/lib/workspace-data";

const num = (n: number) => n.toLocaleString("en-US");
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/* ---------- confirm a downgrade ---------- */

function DowngradeModal({
  current,
  target,
  usage,
  renewsOn,
  onClose,
  onScheduled,
}: {
  current: Plan;
  target: Plan;
  usage: BillingData["usage"];
  renewsOn?: string;
  onClose: () => void;
  onScheduled: (effectiveOn: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const over: string[] = [];
  // Forms are unlimited on every plan, so they never put someone over a limit.
  if (usage.submissions > target.limits.submissions)
    over.push(`submissions (${num(usage.submissions)} this month, ${num(target.limits.submissions)} included)`);
  if (usage.seats > target.limits.seats)
    over.push(`workspace seats (${num(usage.seats)} in use, ${num(target.limits.seats)} included)`);

  const show = (n: number, unlimited = false) => (unlimited ? "Unlimited" : num(n));
  const rows = [
    { label: "Forms", from: show(0, current.limits.forms >= FORMS_CEILING), to: show(0, target.limits.forms >= FORMS_CEILING) },
    { label: "Submissions / month", from: show(current.limits.submissions), to: show(target.limits.submissions) },
    { label: "Workspace seats", from: show(current.limits.seats), to: show(target.limits.seats) },
  ];

  const confirm = async () => {
    setError("");
    setBusy(true);
    try {
      const { effectiveOn } = await scheduleDowngrade(target.id);
      onScheduled(effectiveOn);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't schedule the change. Please try again.");
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Switch to ${target.name}?`}
      description={`Your ${current.name} plan stays active ${
        renewsOn ? `until ${formatDate(renewsOn)}` : "until the end of your paid period"
      }. After that, pay for ${target.name} to continue on it. Until then you keep everything in ${current.name}.`}
      onClose={onClose}
      maxWidth="max-w-[34rem]"
    >
      <dl className="divide-y divide-[#e3e8f0] border-y border-[#e3e8f0]">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between py-3 text-base">
            <dt className="text-[#5b6478]">{r.label}</dt>
            <dd className="text-[#0b1437]">
              {r.from} → <span className="font-semibold">{r.to}</span>
            </dd>
          </div>
        ))}
      </dl>

      {over.length > 0 && (
        <div className="mt-5 rounded-xl border border-[#f0d9a0] bg-[#fff1cf] px-5 py-4">
          <p className="text-base font-semibold text-[#0b1437]">You&apos;re over some {target.name} limits</p>
          <p className="mt-1 text-base text-[#0b1437]">
            You currently use more than {target.name} includes: {over.join("; ")}. Bring usage within these limits
            before the change date.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-[50px] items-center rounded-xl border border-[#e3e8f0] bg-white px-5 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
        >
          Keep {current.name}
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={busy}
          className="inline-flex h-[50px] items-center rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          {busy ? "Scheduling…" : `Switch to ${target.name}`}
        </button>
      </div>
    </Modal>
  );
}

/* ---------- plans ---------- */

export default function BillingPlans({ data }: { data: BillingData }) {
  const current = getPlan(data.planId) ?? PLANS[0];
  const [annual, setAnnual] = useState(data.billing === "yearly");
  const [scheduled, setScheduled] = useState(data.scheduledChange);
  const [target, setTarget] = useState<Plan | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const scheduledPlan = scheduled ? getPlan(scheduled.planId) : undefined;
  const router = useRouter();
  const params = useSearchParams();
  const returnedRef = params.get("reference") ?? params.get("trxref");

  // Back from Paystack: confirm the payment straight away instead of waiting for the webhook.
  useEffect(() => {
    if (!returnedRef) return;
    let stop = false;
    (async () => {
      setMessage({ kind: "ok", text: "Confirming your payment…" });
      for (let i = 0; i < 6 && !stop; i++) {
        try {
          const { status } = await verifyPayment(returnedRef);
          if (stop) return;
          if (status === "paid") {
            setMessage({ kind: "ok", text: "Payment received. Your plan is now active. Thank you!" });
            router.replace("/dashboard/billing");
            router.refresh();
            return;
          }
          if (status === "failed") {
            setMessage({ kind: "error", text: "That payment didn't go through, and you haven't been charged. You can try again." });
            router.replace("/dashboard/billing");
            return;
          }
        } catch {
          /* try again below */
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (!stop) setMessage({ kind: "ok", text: "We're still confirming your payment. Your plan will update within a few minutes. Refresh this page to check." });
    })();
    return () => {
      stop = true;
    };
  }, [returnedRef, router]);

  const upgrade = async (p: Plan) => {
    setMessage(null);
    setBusyId(p.id);
    try {
      const { checkoutUrl } = await startUpgrade({ plan: p.id, billing: annual ? "yearly" : "monthly" });
      window.location.assign(checkoutUrl);
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't start checkout." });
      setBusyId(null);
    }
  };

  const keepCurrent = async () => {
    setMessage(null);
    setBusyId("keep");
    try {
      await cancelScheduledChange();
      setScheduled(undefined);
      setMessage({ kind: "ok", text: `You'll stay on ${current.name}.` });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't cancel the change." });
    } finally {
      setBusyId(null);
    }
  };

  const pill = (on: boolean) =>
    `rounded-lg px-5 py-2.5 text-sm font-medium transition ${
      on ? "bg-[#14246b] text-white" : "text-[#5b6478] hover:text-[#0b1437]"
    }`;

  const baseBtn = "mt-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium transition";

  return (
    <>
      {scheduled && scheduledPlan && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#c9d6f5] bg-[#eaf0fd] px-6 py-5">
          <p className="text-base text-[#0b1437]">
            <span className="font-semibold">Switching to {scheduledPlan.name}</span> on {formatDate(scheduled.effectiveOn)}.
            You keep {current.name} until then.
          </p>
          <button
            type="button"
            onClick={keepCurrent}
            disabled={busyId === "keep"}
            className="inline-flex h-11 items-center rounded-xl border border-[#e3e8f0] bg-white px-4 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
          >
            Keep {current.name}
          </button>
        </div>
      )}

      <div className="mt-8 flex justify-center">
        <div role="group" aria-label="Billing period" className="inline-flex rounded-xl border border-[#e3e8f0] bg-white p-1">
          <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)} className={pill(!annual)}>
            Monthly
          </button>
          <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)} className={pill(annual)}>
            Annual · save {Math.round(ANNUAL_DISCOUNT * 100)}%
          </button>
        </div>
      </div>

      <p className="mt-3 text-center text-xs text-[#5b6478]">
        You pay for one {annual ? "year" : "month"} at a time. We remind you before it ends, and nothing is charged automatically.
      </p>

      <div className="mt-4 min-h-6 text-center" aria-live="polite">
        {message && (
          <p className={`text-sm font-medium ${message.kind === "ok" ? "text-emerald-700" : "text-red-600"}`}>
            {message.text}
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        {PLANS.map((p) => {
          const { perMonth, yearly } = priceFor(p, annual);
          const isCurrent = p.id === current.id;
          const isScheduled = scheduled?.planId === p.id;
          const isUpgrade = p.monthly > current.monthly;

          let button: React.ReactNode;
          if (isCurrent && p.monthly > 0 && data.renewsOn) {
            button = (
              <button
                type="button"
                onClick={() => upgrade(p)}
                disabled={busyId === p.id}
                className={`${baseBtn} bg-[#14246b] text-white shadow-md hover:bg-[#0b1437] disabled:opacity-60`}
              >
                {busyId === p.id ? "Opening checkout…" : `Renew ${p.name}`} <ArrowRight className="size-4" />
              </button>
            );
          } else if (isCurrent) {
            button = (
              <button type="button" disabled className={`${baseBtn} cursor-default bg-[#8793b0] text-white`}>
                Current plan
              </button>
            );
          } else if (isScheduled) {
            button = (
              <button
                type="button"
                disabled
                className={`${baseBtn} cursor-default border border-[#e3e8f0] bg-white text-[#5b6478]`}
              >
                Scheduled for {formatDate(scheduled!.effectiveOn)}
              </button>
            );
          } else if (isUpgrade) {
            button = (
              <button
                type="button"
                onClick={() => upgrade(p)}
                disabled={busyId === p.id}
                className={`${baseBtn} border border-[#e3e8f0] bg-white text-[#0b1437] shadow-sm hover:border-[#14246b] disabled:opacity-60`}
              >
                {busyId === p.id ? "Opening checkout…" : `Upgrade to ${p.name}`} <ArrowRight className="size-4" />
              </button>
            );
          } else {
            button = (
              <button
                type="button"
                onClick={() => setTarget(p)}
                className={`${baseBtn} border border-[#e3e8f0] bg-white text-[#0b1437] shadow-sm hover:border-[#14246b]`}
              >
                Switch to {p.name}
              </button>
            );
          }

          return (
            <section
              key={p.id}
              aria-labelledby={`plan-${p.id}`}
              className={`flex flex-col rounded-2xl border bg-white p-8 ${
                p.featured ? "border-[#2a55d4]/60 shadow-xl shadow-[#14246b]/10" : "border-[#e3e8f0]"
              }`}
            >
              {p.badge && (
                <span className="mb-4 w-fit rounded-md bg-[#e3ebfb] px-2.5 py-1 text-xs font-medium text-[#14246b]">
                  {p.badge}
                </span>
              )}
              <h2 id={`plan-${p.id}`} className="text-2xl font-semibold tracking-tight text-[#0b1437]">
                {p.name}
              </h2>
              <p className="mt-2 text-sm text-[#5b6478]">{p.tagline}</p>

              <div className="mt-12">
                <p className="text-5xl font-semibold tracking-tight text-[#0b1437]">{naira(perMonth)}</p>
                <p className="mt-2 text-xs text-[#5b6478]">
                  {p.monthly === 0
                    ? p.freeNote
                    : annual
                      ? `per month · ${naira(yearly)} billed yearly`
                      : "per month"}
                </p>
              </div>

              <ul className="mb-10 mt-9 space-y-3.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-3 text-sm text-[#0b1437]">
                    <Check className="size-4 shrink-0 text-[#12805c]" aria-hidden /> {f}
                  </li>
                ))}
              </ul>

              {button}
            </section>
          );
        })}
      </div>

      {target && (
        <DowngradeModal
          current={current}
          target={target}
          usage={data.usage}
          renewsOn={data.renewsOn}
          onClose={() => setTarget(null)}
          onScheduled={(effectiveOn) => {
            setScheduled({ planId: target.id, effectiveOn });
            setMessage({ kind: "ok", text: `Your plan will switch to ${target.name} on ${formatDate(effectiveOn)}.` });
            setTarget(null);
          }}
        />
      )}
    </>
  );
}