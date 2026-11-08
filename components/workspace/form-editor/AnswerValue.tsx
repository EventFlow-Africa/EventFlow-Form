"use client";

/*
  Shows one answer so that links, emails, phone numbers and uploaded files can be clicked.
  Place at: components/workspace/form-editor/AnswerValue.tsx
*/

import { Download, ExternalLink, Paperclip } from "lucide-react";
import { downloadHref, fileLabel, isStoredFile, phoneHref, splitLinks } from "@/lib/linkify";

const LINK = "font-medium text-[#14246b] underline decoration-[#14246b]/30 underline-offset-2 hover:decoration-[#14246b] break-all";

export default function AnswerValue({ type, value }: { type: string; value: string }) {
  const v = (value ?? "").trim();
  if (!v) return <span className="text-[#9aa3b5]">—</span>;

  // Uploaded files: open it, or download it.
  if (type === "file" || isStoredFile(v)) {
    if (isStoredFile(v)) {
      return (
        <span className="flex flex-wrap items-center gap-2">
          <span className="inline-flex max-w-full items-center gap-1.5 text-sm text-[#0b1437]">
            <Paperclip className="size-4 shrink-0 text-[#5b6478]" aria-hidden />
            <span className="truncate">{fileLabel(v)}</span>
          </span>
          <a href={v} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-[#d9dfeb] px-2.5 py-1 text-sm font-medium text-[#14246b] hover:bg-[#f4f7fc]">
            <ExternalLink className="size-3.5" aria-hidden /> Open
          </a>
          <a href={downloadHref(v)} download className="inline-flex items-center gap-1 rounded-lg bg-[#14246b] px-2.5 py-1 text-sm font-medium text-white hover:opacity-90">
            <Download className="size-3.5" aria-hidden /> Download
          </a>
        </span>
      );
    }
  }

  if (type === "tel") {
    const href = phoneHref(v);
    if (href) return <a href={href} className={LINK}>{v}</a>;
  }

  // Everything else: any link or email inside the text becomes clickable.
  return (
    <span className="whitespace-pre-wrap break-words">
      {splitLinks(v).map((p, i) =>
        p.type === "text" ? (
          <span key={i}>{p.text}</span>
        ) : (
          <a key={i} href={p.href} {...(p.type === "url" ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={LINK}>
            {p.text}
          </a>
        ),
      )}
    </span>
  );
}