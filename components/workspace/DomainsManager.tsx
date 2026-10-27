"use client";

/*
  Add a custom domain, copy the DNS records to set up, check them, and remove domains.
  Place at: components/workspace/DomainsManager.tsx
*/

import { useState } from "react";
import { Check, Copy, Globe, Plus, RefreshCw, Trash2 } from "lucide-react";
import { addDomain, removeDomain, verifyDomain } from "@/lib/workspace-client";
import type { Domain, DomainStatus } from "@/lib/workspace-data";

const STEPS = [
  "Add your domain or subdomain",
  "Add the DNS records we give you at your domain provider",
  "Check the records so we can confirm you own the domain",
  "Wait for secure (HTTPS) activation, then share your new links",
];

const STATUS: Record<DomainStatus, { label: string; cls: string }> = {
  pending: { label: "Unverified · not active", cls: "text-[#c9791a]" },
  verifying: { label: "Checking DNS…", cls: "text-[#2a55d4]" },
  active: { label: "Active", cls: "text-emerald-700" },
  failed: { label: "Verification failed", cls: "text-red-600" },
  paused: { label: "Paused · plan change", cls: "text-[#c9791a]" },
};

/** "https://Forms.Brand.com/path" -> "forms.brand.com" */
function normalizeHostname(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split(/[/?#]/)[0]
    .replace(/\.$/, "");
}

function validateHostname(h: string) {
  if (!h) return "Enter a domain or subdomain.";
  if (h.length > 253) return "That domain is too long.";
  if (/:\d+$/.test(h)) return "Leave out the port number.";
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h)) {
    return "Enter a valid domain like forms.yourbrand.com. Use the ASCII (xn--) form for non-English characters.";
  }
  return "";
}

const inputCls =
  "h-[50px] w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#8a93a6] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

export default function DomainsManager({ initial }: { initial: Domain[] }) {
  const [domains, setDomains] = useState<Domain[]>(initial);
  const [value, setValue] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const say = (kind: "ok" | "error", text: string) => setMessage({ kind, text });
  const fail = (err: unknown, fallback: string) => say("error", err instanceof Error ? err.message : fallback);
  const replace = (next: Domain) => setDomains((list) => list.map((d) => (d.id === next.id ? next : d)));

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const hostname = normalizeHostname(value);
    const problem = validateHostname(hostname);
    if (problem) {
      setFieldError(problem);
      return;
    }
    if (domains.some((d) => d.hostname === hostname)) {
      setFieldError("That domain is already on your workspace.");
      return;
    }

    setAdding(true);
    try {
      const created = await addDomain(hostname);
      setDomains((list) => [created, ...list]);
      setValue("");
      say("ok", `${created.hostname} added. Add the DNS records below, then check them.`);
    } catch (err) {
      fail(err, "Couldn't add that domain. Please try again.");
    } finally {
      setAdding(false);
    }
  };

  const check = async (d: Domain) => {
    setMessage(null);
    setWorkingId(d.id);
    replace({ ...d, status: "verifying" });
    try {
      const next = await verifyDomain(d.id);
      replace(next);
      if (next.status === "active") say("ok", `${next.hostname} is active.`);
      else
        say(
          "error",
          next.error ??
            "We couldn't find the records yet. DNS changes can take a few minutes to a few hours, so try again soon.",
        );
    } catch (err) {
      replace(d);
      fail(err, "Couldn't check the domain. Please try again.");
    } finally {
      setWorkingId(null);
    }
  };

  const remove = async (d: Domain) => {
    if (!window.confirm(`Remove ${d.hostname}? Links using this domain will stop working.`)) return;
    setMessage(null);
    setWorkingId(d.id);
    try {
      await removeDomain(d.id);
      setDomains((list) => list.filter((x) => x.id !== d.id));
      say("ok", `${d.hostname} was removed.`);
    } catch (err) {
      fail(err, "Couldn't remove that domain.");
    } finally {
      setWorkingId(null);
    }
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 2000);
    } catch {
      say("error", "Couldn't copy automatically. Select the text and copy it manually.");
    }
  };

  return (
    <div className="mt-10">
      <div className="rounded-2xl border border-[#c9d6f5] bg-[#eaf0fd] px-6 py-5">
        <p className="text-base font-semibold text-[#0b1437]">Before you start</p>
        <p className="mt-1 text-base text-[#0b1437]">
          You&apos;ll need access to your domain&apos;s DNS settings. Your forms keep working at their current links
          while the domain is being set up.
        </p>
      </div>

      {/* Add */}
      <form noValidate onSubmit={add} className="mt-10">
        <label htmlFor="domain" className="mb-2 block text-base font-medium text-[#0b1437]">
          Domain or subdomain
        </label>
        <input
          id="domain"
          value={value}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => {
            setValue(e.target.value);
            setFieldError("");
          }}
          placeholder="forms.yourbrand.com"
          aria-invalid={!!fieldError}
          aria-describedby={fieldError ? "domain-error" : undefined}
          className={inputCls}
        />
        {fieldError && (
          <p id="domain-error" role="alert" className="mt-2 text-sm text-red-600">
            {fieldError}
          </p>
        )}
        <button
          type="submit"
          disabled={adding}
          className="mt-5 inline-flex h-[50px] items-center gap-2.5 rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          <Plus className="size-5" aria-hidden /> {adding ? "Adding…" : "Add domain"}
        </button>
      </form>

      <div className="mt-4 min-h-6" aria-live="polite">
        {message && (
          <p className={`text-sm font-medium ${message.kind === "ok" ? "text-emerald-700" : "text-red-600"}`}>
            {message.text}
          </p>
        )}
      </div>

      {/* Domains */}
      {domains.length > 0 && (
        <ul className="mt-6 divide-y divide-[#e3e8f0] border-y border-[#e3e8f0]">
          {domains.map((d) => {
            const st = STATUS[d.status];
            const working = workingId === d.id;
            return (
              <li key={d.id} className="py-7">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <Globe className="size-7 shrink-0 text-[#2a55d4]" strokeWidth={1.5} aria-hidden />
                    <div>
                      <p className="break-all text-xl font-medium text-[#0b1437]">{d.hostname}</p>
                      <p className={`mt-0.5 text-base ${st.cls}`}>{st.label}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {d.status === "active" ? (
                      <a
                        href={`https://${d.hostname}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 items-center rounded-xl border border-[#e3e8f0] bg-white px-4 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b]"
                      >
                        Open site
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => check(d)}
                        disabled={working}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#e3e8f0] bg-white px-4 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
                      >
                        <RefreshCw className={`size-4 ${d.status === "verifying" ? "animate-spin" : ""}`} aria-hidden />
                        {d.status === "verifying" ? "Checking…" : "Check DNS"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(d)}
                      disabled={working}
                      aria-label={`Remove ${d.hostname}`}
                      className="grid size-11 place-items-center rounded-xl text-[#5b6478] transition hover:bg-white hover:text-red-600 disabled:opacity-60"
                    >
                      <Trash2 className="size-5" />
                    </button>
                  </div>
                </div>

                {(d.status === "failed" || d.status === "paused") && d.error && (
                  <p role="alert" className="mt-4 text-sm text-red-600">
                    {d.error}
                  </p>
                )}

                {d.status !== "active" && d.status !== "paused" &&
                  (d.dnsRecords.length > 0 ? (
                    <div className="mt-6">
                      <p className="text-sm font-semibold text-[#0b1437]">Add these records at your domain provider</p>
                      <div className="mt-3 overflow-x-auto rounded-xl border border-[#e3e8f0] bg-white">
                        <table className="w-full min-w-[34rem] text-left text-sm">
                          <thead>
                            <tr className="border-b border-[#e3e8f0] text-xs font-semibold uppercase tracking-wider text-[#5b6478]">
                              <th scope="col" className="px-4 py-3">Type</th>
                              <th scope="col" className="px-4 py-3">Name</th>
                              <th scope="col" className="px-4 py-3">Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#e3e8f0]">
                            {d.dnsRecords.map((r, i) => (
                              <tr key={`${r.type}-${r.name}-${i}`}>
                                <td className="px-4 py-3 font-medium text-[#0b1437]">{r.type}</td>
                                {(["name", "value"] as const).map((field) => {
                                  const key = `${d.id}-${i}-${field}`;
                                  return (
                                    <td key={field} className="px-4 py-3">
                                      <span className="flex items-center gap-2">
                                        <code className="break-all font-mono text-[13px] text-[#0b1437]">{r[field]}</code>
                                        <button
                                          type="button"
                                          onClick={() => copy(key, r[field])}
                                          aria-label={`Copy ${field} for ${r.type} record`}
                                          className="grid size-8 shrink-0 place-items-center rounded-md text-[#5b6478] transition hover:bg-[#f6f8fc] hover:text-[#0b1437]"
                                        >
                                          {copiedKey === key ? (
                                            <Check className="size-4 text-emerald-600" />
                                          ) : (
                                            <Copy className="size-4" />
                                          )}
                                        </button>
                                      </span>
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="mt-3 text-sm text-[#5b6478]">
                        DNS changes can take a few minutes to a few hours to show up. Once the records are in place,
                        choose Check DNS.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-5 text-sm text-[#5b6478]">
                      Your DNS records are being prepared. Check back in a moment.
                    </p>
                  ))}
              </li>
            );
          })}
        </ul>
      )}

      {/* How it works */}
      <ol className="mt-10 space-y-5">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-baseline gap-5 text-base text-[#0b1437]">
            <span className="w-8 shrink-0 text-xl font-light tabular-nums text-[#2a55d4]" aria-hidden>
              0{i + 1}
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}