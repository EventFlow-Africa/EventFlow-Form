"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Code2, Copy, Download } from "lucide-react";

const btn =
  "inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-4 py-2.5 text-sm font-semibold transition hover:border-ink disabled:opacity-40";

/** `link` is empty until the page knows its own address. */
export function QrCard({ link, slug, enabled }: { link: string; slug: string; enabled: boolean }) {
  const [src, setSrc] = useState("");
  const local = /localhost|127\.0\.0\.1/.test(link);

  useEffect(() => {
    if (!link) return;
    let alive = true;
    QRCode.toDataURL(link, { margin: 2, width: 640, color: { dark: "#0b0d1e", light: "#ffffff" } })
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(""));
    return () => { alive = false; };
  }, [link]);

  return (
    <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-black/[0.08] bg-white p-4">
      <div className={`grid size-32 shrink-0 place-items-center rounded-xl border border-black/[0.08] bg-white ${enabled ? "" : "opacity-40"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt="QR code for your form link" className="size-28" /> : <span className="text-xs text-ink/50">Loading</span>}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">QR code</h3>
        <p className="mt-1 text-sm text-ink/70">Put it on a flyer, a screen or a badge so people can open your form with their phone camera.</p>
        {local && <p className="mt-2 text-xs text-amber-700">This code points to localhost, so other phones can&apos;t open it. It will work once your site is live.</p>}
        <a
          href={src || undefined}
          download={`${slug}-qr.png`}
          aria-disabled={!src}
          className={`${btn} mt-3 ${src ? "" : "pointer-events-none opacity-40"}`}
        >
          <Download className="size-4" /> Download PNG
        </a>
      </div>
    </div>
  );
}

export function EmbedCard({ link, title, enabled }: { link: string; title: string; enabled: boolean }) {
  const [copied, setCopied] = useState(false);
  const safeTitle = title.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const code = `<iframe src="${link}" width="100%" height="700" style="border:0" title="${safeTitle}" loading="lazy"></iframe>`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className="rounded-2xl border border-black/[0.08] bg-white p-4">
      <h3 className="flex items-center gap-2 font-semibold"><Code2 className="size-4" aria-hidden /> Embed on your website</h3>
      <p className="mt-1 text-sm text-ink/70">Paste this where you want the form to appear. Change the height if your form is longer.</p>
      <textarea
        readOnly
        rows={3}
        aria-label="Embed code"
        value={link ? code : ""}
        onFocus={(e) => e.currentTarget.select()}
        className={`mt-3 w-full resize-none rounded-xl border border-black/[0.12] bg-mist p-3 font-mono text-xs ${enabled ? "" : "opacity-60"}`}
      />
      <button type="button" onClick={copy} disabled={!link} className={`${btn} mt-3`}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy code"}
      </button>
    </div>
  );
}