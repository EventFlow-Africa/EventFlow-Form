/*
  Turns plain text into clickable pieces. Safe on the server and in the browser.
  Place at: lib/linkify.ts
*/

export type Piece = { type: "text"; text: string } | { type: "url"; text: string; href: string } | { type: "email"; text: string; href: string };

const LINK_RE = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

/** Splits text into plain text, web links and email addresses. Trailing punctuation stays outside the link. */
export function splitLinks(text: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    let hit = m[0];
    const start = m.index ?? 0;
    const trail = hit.match(/[.,;:!?)\]]+$/)?.[0] ?? "";
    if (trail) hit = hit.slice(0, -trail.length);
    if (!hit) continue;
    if (start > last) out.push({ type: "text", text: text.slice(last, start) });
    if (hit.includes("@") && !/^https?:\/\//i.test(hit) && !hit.startsWith("www.")) {
      out.push({ type: "email", text: hit, href: `mailto:${hit}` });
    } else {
      out.push({ type: "url", text: hit, href: /^https?:\/\//i.test(hit) ? hit : `https://${hit}` });
    }
    last = start + hit.length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

/** A file that was uploaded to our storage. */
export const isStoredFile = (v: string) => /^https:\/\/res\.cloudinary\.com\/[^\s]{5,500}$/.test(v.trim());

/** A link that makes the browser download the file instead of showing it. */
export function downloadHref(url: string): string {
  return url.includes("/image/upload/") && !url.includes("/fl_attachment")
    ? url.replace("/image/upload/", "/image/upload/fl_attachment/")
    : url;
}

/** "portfolio.pdf" from the web address (best effort). */
export function fileLabel(url: string): string {
  try {
    const last = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    return last && last.length <= 60 ? last : "Uploaded file";
  } catch {
    return "Uploaded file";
  }
}

/** A phone number worth turning into a tap-to-call link. */
export const phoneHref = (v: string) => {
  const d = v.replace(/[^\d+]/g, "");
  return d.replace(/\D/g, "").length >= 7 ? `tel:${d}` : "";
};