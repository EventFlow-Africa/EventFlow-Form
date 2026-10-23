"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, Mail, MessageCircle, Share2 } from "lucide-react";
import type { FormDoc } from "@/lib/form-types";

/**
 * Link and QR code for one form. Available on every plan, Free included.
 * The link only works once the form is published, so drafts see a short note instead.
 *
 * Needs:  npm i qrcode   and   npm i -D @types/qrcode
 */
export default function ShareLinkCard({ form }: { form: FormDoc }) {
  const published = form.status === "published";
  const inputRef = useRef<HTMLInputElement>(null);

  const [origin, setOrigin] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    setCanShare(typeof navigator.share === "function");
  }, []);

  // The server builds the full link (it may use a custom domain). Fall back to this site's own link.
  const url = form.publicUrl || (origin && form.slug ? `${origin}/f/${form.slug}` : "");
  const title = form.title.trim() || "Form";

  // Draw the QR code in the browser. Only for published forms, because a draft's link doesn't work yet.
  useEffect(() => {
    let cancelled = false;
    if (!published || !url) {
      setQr("");
      return;
    }
    import("qrcode")
      .then(({ toDataURL }) =>
        toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: "M", color: { dark: "#0b1437", light: "#ffffff" } }),
      )
      .then((data) => {
        if (!cancelled) setQr(data);
      })
      .catch(() => {
        if (!cancelled) setQr("");
      });
    return () => {
      cancelled = true;
    };
  }, [url, published]);

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      inputRef.current?.select(); // the person can press Ctrl+C or long-press to copy
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title, text: `Please fill in: ${title}`, url });
    } catch {
      /* closed without sharing */
    }
  };

  const btn =
    "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#e3e8f0] bg-white px-3.5 text-sm font-medium text-[#0b1437] transition hover:border-[#14246b] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-[#e3e8f0]";

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`;
  const mailto = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`Please fill in this form:\n${url}`)}`;

  return (
    <section aria-labelledby="share-title" className="space-y-4">
      <h3 id="share-title" className="sr-only">
        Share your form
      </h3>

      {!published && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Publish this form to start sharing it. The link and QR code will work as soon as it&apos;s published.
        </p>
      )}

      <div>
        <label htmlFor="share-link" className="mb-2 block text-sm font-medium text-[#0b1437]">
          Form link
        </label>
        <div className="flex gap-2">
          <input
            id="share-link"
            ref={inputRef}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 min-w-0 flex-1 rounded-xl border border-[#e3e8f0] bg-[#f7f9fd] px-4 text-[15px] text-[#0b1437] outline-none focus:border-[#14246b]"
          />
          <button type="button" onClick={copy} disabled={!url} className={btn} aria-label="Copy link">
            {copied ? <Check className="size-4 text-green-600" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p aria-live="polite" className="sr-only">
          {copied ? "Link copied" : ""}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {published && url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className={btn}>
            <ExternalLink className="size-4" aria-hidden /> Open link
          </a>
        ) : (
          <button type="button" disabled className={btn}>
            <ExternalLink className="size-4" aria-hidden /> Open link
          </button>
        )}

        {canShare && (
          <button type="button" onClick={share} disabled={!published || !url} className={btn}>
            <Share2 className="size-4" aria-hidden /> Share
          </button>
        )}

        {published && url ? (
          <>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={btn}>
              <MessageCircle className="size-4" aria-hidden /> WhatsApp
            </a>
            <a href={mailto} className={btn}>
              <Mail className="size-4" aria-hidden /> Email
            </a>
          </>
        ) : (
          <>
            <button type="button" disabled className={btn}>
              <MessageCircle className="size-4" aria-hidden /> WhatsApp
            </button>
            <button type="button" disabled className={btn}>
              <Mail className="size-4" aria-hidden /> Email
            </button>
          </>
        )}
      </div>

      <div className="rounded-2xl border border-[#e3e8f0] bg-white p-4">
        <p className="mb-3 text-sm font-medium text-[#0b1437]">QR code</p>
        <div className="flex flex-wrap items-center gap-5">
          <div className="grid size-44 shrink-0 place-items-center rounded-xl border border-[#e3e8f0] bg-white">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`QR code that opens ${title}`} className="size-40" />
            ) : (
              <p className="px-4 text-center text-xs text-[#5b6478]">
                {published ? "Making your QR code…" : "Appears once the form is published"}
              </p>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-sm text-[#5b6478]">
              Print it on a flyer or show it on a screen. People scan it with their phone camera to open the form.
            </p>
            {qr ? (
              <a href={qr} download={`${form.slug || "form"}-qr.png`} className={btn}>
                <Download className="size-4" aria-hidden /> Download QR code
              </a>
            ) : (
              <button type="button" disabled className={btn}>
                <Download className="size-4" aria-hidden /> Download QR code
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}