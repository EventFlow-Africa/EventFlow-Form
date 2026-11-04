"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Gift, Loader2, Share2 } from "lucide-react";
import type { ReferralSummary } from "@/lib/referral-types";

const STAGE: Record<string, { text: string; cls: string }> = {
  registered: { text: "Signed up", cls: "bg-[#eef1f8] text-[#5b6478]" },
  form_created: { text: "Created a form", cls: "bg-[#fff6e0] text-[#8a5a00]" },
  published: { text: "Published ✓", cls: "bg-[#e3f7ea] text-[#17703a]" },
  review: { text: "Under review", cls: "bg-[#fdeaea] text-[#a32020]" },
};

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#e3e8f0] bg-white p-4">
      <p className="text-3xl font-semibold text-[#0b1437]">{value}</p>
      <p className="mt-1 text-sm text-[#5b6478]">{label}</p>
    </div>
  );
}

export default function ReferralDashboard() {
  const [data, setData] = useState<ReferralSummary | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/referrals", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Couldn't load your referrals.");
      setData(json as ReferralSummary);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your referrals.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error)
    return (
      <p className="rounded-xl border border-[#f1c9c9] bg-[#fdeaea] p-4 text-sm text-[#a32020]">
        {error}{" "}
        <button className="underline" onClick={load}>
          Try again
        </button>
      </p>
    );
  if (!data)
    return (
      <p className="flex items-center gap-2 text-[#5b6478]">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
      </p>
    );

  const { reward } = data;
  const pct = Math.round((data.progress / data.target) * 100);
  const message = `Join me on EventFlow Forms, a simple way to build forms. Sign up with my link: ${data.link}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy your link:", data.link);
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "EventFlow Forms", text: "Build forms with EventFlow Forms.", url: data.link });
      } catch {
        /* closed */
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    }
  };

  const status =
    reward.state === "available"
      ? { title: "Reward unlocked", body: `${reward.percent}% off your next subscription, one time. It's applied at checkout.`, cls: "border-[#bfe5cc] bg-[#e3f7ea]" }
      : reward.state === "reserved"
        ? { title: "Reward in use", body: "It's set aside for a checkout in progress. If that payment doesn't go through, it comes back.", cls: "border-[#f3e0a8] bg-[#fff6e0]" }
        : reward.state === "redeemed"
          ? { title: "Reward used", body: `Used${reward.redeemedAt ? ` on ${new Date(reward.redeemedAt).toLocaleDateString()}` : ""}. ${data.allowMultiple ? `Invite ${data.target} more friends to earn ${data.discountPercent}% off again.` : "It can't be used again."}`, cls: "border-[#e3e8f0] bg-[#f6f8fc]" }
          : reward.state === "expired"
            ? { title: "Reward expired", body: "This reward is no longer valid.", cls: "border-[#f1c9c9] bg-[#fdeaea]" }
            : { title: "Not yet eligible", body: `${data.target - data.progress} more successful referral${data.target - data.progress === 1 ? "" : "s"} to unlock ${data.discountPercent}% off.`, cls: "border-[#e3e8f0] bg-[#f6f8fc]" };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#e3e8f0] bg-white p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-[#0b1437]">
          <Gift className="size-5 text-[#14246b]" aria-hidden /> Invite {data.target} friends, get {data.discountPercent}% off
        </h2>
        <p className="mt-1 text-sm text-[#5b6478]">
          A friend counts once they sign up, create a form <strong>and publish it</strong>. Signing up alone doesn&apos;t count.
        </p>
        <p className="mt-1 text-sm text-[#5b6478]">
          The discount applies <strong>once</strong>, to your next subscription. Invite another {data.target} friends to earn it again.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input readOnly value={data.link} onFocus={(e) => e.currentTarget.select()} aria-label="Your referral link" className="h-12 min-w-0 flex-1 rounded-xl border border-[#e3e8f0] bg-[#f6f8fc] px-4 text-base text-[#0b1437]" />
          <button onClick={copy} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#14246b] px-5 font-medium text-white">
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button onClick={share} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#e3e8f0] bg-white px-5 font-medium text-[#0b1437]">
            <Share2 className="size-4" aria-hidden /> Share
          </button>
        </div>
        <p className="mt-2 text-sm text-[#5b6478]">Your code: <span className="font-mono font-medium text-[#0b1437]">{data.code}</span></p>
      </section>

      <section className="grid grid-cols-3 gap-3">
        <Stat label="Friends invited" value={data.invited} />
        <Stat label="Successful" value={data.successful} />
        <Stat label="Pending" value={data.pending} />
      </section>

      <section className="rounded-2xl border border-[#e3e8f0] bg-white p-5">
        <div className="flex items-baseline justify-between">
          <h3 className="font-semibold text-[#0b1437]">Progress</h3>
          <p className="text-sm font-medium text-[#0b1437]">{data.progress}/{data.target}</p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#eef1f8]" role="progressbar" aria-valuemin={0} aria-valuemax={data.target} aria-valuenow={data.progress}>
          <div className="h-full rounded-full bg-[#14246b] transition-all" style={{ width: `${pct}%` }} />
        </div>
      </section>

      <section className={`rounded-2xl border p-5 ${status.cls}`}>
        <h3 className="font-semibold text-[#0b1437]">{status.title}</h3>
        <p className="mt-1 text-sm text-[#2b3550]">{status.body}</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-[#5b6478]">Available discount</dt><dd className="font-medium text-[#0b1437]">{reward.state === "available" || reward.state === "reserved" ? `${reward.percent}%` : "None"}</dd></div>
          <div><dt className="text-[#5b6478]">Redemption</dt><dd className="font-medium text-[#0b1437]">{reward.state === "redeemed" ? "Redeemed" : reward.state === "reserved" ? "In checkout" : reward.state === "available" ? "Not yet redeemed" : "—"}</dd></div>
          <div><dt className="text-[#5b6478]">Expires</dt><dd className="font-medium text-[#0b1437]">{reward.expiresAt ? new Date(reward.expiresAt).toLocaleDateString() : "Never"}</dd></div>
        </dl>
      </section>

      {data.friends.length > 0 && (
        <section className="rounded-2xl border border-[#e3e8f0] bg-white p-5">
          <h3 className="mb-3 font-semibold text-[#0b1437]">Your friends</h3>
          <ul className="divide-y divide-[#eef1f8]">
            {data.friends.map((f, i) => (
              <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-[#0b1437]">{f.label}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STAGE[f.stage].cls}`}>{STAGE[f.stage].text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}