/*
  Builds the printable page for an AI answer. The browser's "Save as PDF" turns it into a PDF,
  so every letter (₦, accents, Yoruba, Igbo, Hausa) comes out right.
  Place at: lib/ai-export.ts
*/

import { fileLabel, isStoredFile, splitLinks } from "./linkify";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain text to safe HTML, with links, emails and uploaded files clickable. */
function rich(text: string) {
  return splitLinks(text)
    .map((p) =>
      p.type === "text"
        ? esc(p.text)
        : `<a href="${esc(p.href)}">${esc(p.type === "url" && isStoredFile(p.href) ? `Open file (${fileLabel(p.href)})` : p.text)}</a>`,
    )
    .join("")
    .replace(/\n/g, "<br>");
}

export function answerPage(input: { formTitle: string; question: string; answer: string }) {
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const title = `Ask AI - ${input.formTitle || "Responses"}`.slice(0, 120);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0b1437; line-height: 1.6; font-size: 14px; margin: 0; padding: 24px; max-width: 800px; margin-inline: auto; }
  header { border-bottom: 2px solid #14246b; padding-bottom: 12px; margin-bottom: 20px; }
  .brand { font-weight: 700; color: #14246b; font-size: 13px; letter-spacing: .04em; text-transform: uppercase; }
  h1 { font-size: 20px; margin: 6px 0 2px; }
  .meta { color: #5b6478; font-size: 12px; }
  .label { font-size: 11px; font-weight: 700; color: #5b6478; text-transform: uppercase; letter-spacing: .06em; margin: 18px 0 6px; }
  .q { background: #f1f4fa; border-radius: 10px; padding: 12px 14px; }
  .a { padding: 2px 2px; }
  a { color: #14246b; word-break: break-all; }
  footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #e3e8f0; color: #5b6478; font-size: 11px; }
  .bar { position: sticky; top: 0; background: #fff; padding: 0 0 12px; text-align: right; }
  .bar button { background: #14246b; color: #fff; border: 0; border-radius: 8px; padding: 9px 16px; font-size: 14px; cursor: pointer; }
  @media print { .bar { display: none; } body { padding: 0; } }
</style></head>
<body>
<div class="bar"><button onclick="window.print()">Save as PDF / Print</button></div>
<header>
  <div class="brand">EventFlow Forms · EventFlow AI</div>
  <h1>${esc(input.formTitle || "Responses")}</h1>
  <div class="meta">${esc(date)}</div>
</header>
<div class="label">Question</div>
<div class="q">${rich(input.question)}</div>
<div class="label">Answer</div>
<div class="a">${rich(input.answer)}</div>
<footer>Created with EventFlow AI from the responses to this form. Check important details yourself.</footer>
<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},400)});</script>
</body></html>`;
}

