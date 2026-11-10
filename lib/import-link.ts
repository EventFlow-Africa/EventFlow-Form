import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { HttpError } from "./forms-store";

/**
 * Fetches the PUBLIC page of a form from another platform and reduces it to text that the
 * existing AI import (lib/ai-import.ts) can read.
 *
 * Because this makes our server fetch a web address a person typed in, it is locked down:
 * only listed platforms, https only, no ports or logins in the address, redirects checked at
 * every hop, private network addresses refused, and a limit on time and size.
 */

const MAX_BYTES = 2_000_000;
const MAX_TEXT = 30_000;
const TIMEOUT_MS = 8_000;
const MAX_HOPS = 5;

/** Hosts we will fetch. A name matches itself and any subdomain of it. */
const PLATFORMS: { host: string; name: string }[] = [
  { host: "docs.google.com", name: "Google Forms" },
  { host: "forms.google.com", name: "Google Forms" },
  { host: "forms.gle", name: "Google Forms" },
  { host: "zohopublic.com", name: "Zoho Forms" },
  { host: "zohopublic.eu", name: "Zoho Forms" },
  { host: "zohopublic.in", name: "Zoho Forms" },
  { host: "zohopublic.com.au", name: "Zoho Forms" },
  { host: "zfrmz.com", name: "Zoho Forms" },
  { host: "zfrmz.eu", name: "Zoho Forms" },
  { host: "zfrmz.in", name: "Zoho Forms" },
  { host: "jotform.com", name: "Jotform" },
  { host: "jotform.me", name: "Jotform" },
  { host: "cognitoforms.com", name: "Cognito Forms" },
  { host: "typeform.com", name: "Typeform" },
  { host: "tally.so", name: "Tally" },
  { host: "wufoo.com", name: "Wufoo" },
  { host: "formstack.com", name: "Formstack" },
  { host: "paperform.co", name: "Paperform" },
];

export function platformFor(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  const hit = PLATFORMS.find((p) => host === p.host || host.endsWith(`.${p.host}`));
  if (!hit) return null;
  // docs.google.com also hosts Docs and Sheets. Only the Forms part is allowed.
  if (host === "docs.google.com" && !url.pathname.startsWith("/forms/")) return null;
  return hit.name;
}

/* ---------- network safety ---------- */

export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  const v = ip.toLowerCase();
  return v === "::" || v === "::1" || v.startsWith("::ffff:") || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb");
}

async function assertPublicHost(host: string) {
  if (isIP(host)) throw new HttpError(422, "Paste the link from your form platform, not an IP address.");
  let addrs: { address: string }[];
  try {
    addrs = await lookup(host, { all: true });
  } catch {
    throw new HttpError(422, "We couldn't reach that address. Check the link and try again.");
  }
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw new HttpError(422, "We can't open that address.");
  }
}

async function readLimited(res: Response, limit: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw new HttpError(422, "That page is too large to import. Try a screenshot or PDF instead.");
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

// Some platforms refuse requests that don't look like a normal browser opening the page (error 401 or 403).
// We try as a desktop browser first, then once more as a phone browser.
const BROWSER_HEADERS: Record<string, string>[] = [
  {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Upgrade-Insecure-Requests": "1",
  },
  {
    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9",
  },
];

/**
 * A Google Forms link that ends in /formResponse (the address answers are sent to), /prefill or /closedform
 * is the same form. The page that actually shows it is /viewform.
 */
function showFormPage(url: URL): URL {
  const g = /^\/forms\/d\/e\/([A-Za-z0-9_-]+)\/(?:formResponse|viewform|prefill|closedform)\/?$/.exec(url.pathname);
  return g && url.hostname === "docs.google.com" ? new URL(`https://docs.google.com/forms/d/e/${g[1]}/viewform`) : url;
}

async function fetchPage(start: URL): Promise<{ html: string; url: URL; platform: string }> {
  let url = start;
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    url = showFormPage(url);
    const platform = platformFor(url);
    if (!platform) {
      if (url.hostname === "accounts.google.com") {
        throw new HttpError(
          422,
          "That Google Form isn't public. In Google Forms, open Send and allow anyone with the link to respond, then try again.",
        );
      }
      throw new HttpError(
        422,
        "We can't import from that website yet. Use a screenshot or PDF of the form instead, or paste its questions.",
      );
    }
    await assertPublicHost(url.hostname);

    let res: Response | undefined;
    for (const headers of BROWSER_HEADERS) {
      try {
        res = await fetch(url, { redirect: "manual", headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      } catch {
        throw new HttpError(422, "We couldn't open that link in time. Check it and try again.");
      }
      if (![401, 403, 429].includes(res.status)) break;
      await res.body?.cancel().catch(() => {});
    }
    if (!res) throw new HttpError(422, "We couldn't open that link. Check it and try again.");

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get("location");
      if (!location) throw new HttpError(422, "That link didn't lead to a form.");
      try {
        url = new URL(location, url);
      } catch {
        throw new HttpError(422, "That link didn't lead to a form.");
      }
      if (url.protocol !== "https:") throw new HttpError(422, "That link didn't lead to a secure page.");
      continue;
    }

    if (res.status === 404 || res.status === 410) {
      throw new HttpError(422, "We couldn't find that form. Check the link and make sure the form is public.");
    }
    if (res.status === 401 || res.status === 403) {
      console.error(`[import-link] ${platform} refused the request (${res.status}) for ${url.hostname}`);
      throw new HttpError(
        422,
        platform === "Google Forms"
          ? "That Google Form needs a sign-in to open. In Google Forms, open Settings, turn off \"Restrict to users in your organisation\" and sign-in requirements, then try again. Or upload a screenshot or PDF instead."
          : `${platform} didn't let us open that form. Make sure the form is public (not a draft, edit or preview link). If it is, upload a screenshot or PDF of it instead.`,
      );
    }
    if (res.status === 429) {
      throw new HttpError(422, `${platform} is limiting requests right now. Wait a minute and try again, or upload a screenshot or PDF.`);
    }
    if (!res.ok) {
      throw new HttpError(422, `That page couldn't be opened (error ${res.status}). Check the link and try again.`);
    }
    if (!/text\/html|application\/xhtml/i.test(res.headers.get("content-type") ?? "")) {
      throw new HttpError(422, "That link didn't lead to a form page.");
    }
    return { html: await readLimited(res, MAX_BYTES), url, platform };
  }
  throw new HttpError(422, "That link redirects too many times.");
}

/* ---------- turning a page into text ---------- */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** Keeps what matters for a form: visible text, the choices in dropdowns and the kind of each box. */
export function htmlToText(html: string): string {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const body = html
    .replace(/<(script|style|noscript|svg|head|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<option\b[^>]*>([\s\S]*?)<\/option>/gi, (_, t: string) => `\n• option: ${t}\n`)
    .replace(/<textarea\b[^>]*>[\s\S]*?<\/textarea>/gi, " [long text box] ")
    .replace(/<input\b([^>]*)>/gi, (_, attrs: string) => {
      const type = /\btype\s*=\s*["']?([a-z-]+)/i.exec(attrs)?.[1]?.toLowerCase() ?? "text";
      if (["hidden", "submit", "button", "image", "reset"].includes(type)) return " ";
      const required = /\brequired\b|aria-required\s*=\s*["']true/i.test(attrs) ? ", required" : "";
      const hint = /\b(?:aria-label|placeholder)\s*=\s*"([^"]*)"/i.exec(attrs)?.[1];
      return ` [${type} box${required}${hint ? `: ${hint}` : ""}] `;
    })
    .replace(/<\/(p|div|li|tr|h[1-6]|label|legend|fieldset|section)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const text = decode(`${title ? `Page title: ${title}\n` : ""}${body}`)
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return text;
}

/** Google Forms puts the whole form into the page as a data block. */
function googleFormsData(html: string): string | null {
  const m = /FB_PUBLIC_LOAD_DATA_\s*=\s*([\s\S]*?);\s*<\/script>/.exec(html);
  return m ? m[1].trim() : null;
}

/**
 * The text the AI import should read for a public form link.
 * Throws a plain-language HttpError when the link can't be used.
 */
export async function textFromFormLink(rawLink: string): Promise<{ text: string; platform: string }> {
  let start: URL;
  try {
    // People often paste "forms.gle/abc" or "docs.google.com/..." without the https:// at the start.
    const typed = rawLink.trim().replace(/^http:\/\//i, "https://");
    start = new URL(/^https:\/\//i.test(typed) ? typed : `https://${typed}`);
  } catch {
    throw new HttpError(400, "Paste the full link to your form, starting with https://");
  }
  if (start.protocol !== "https:" || start.username || start.password || (start.port && start.port !== "443")) {
    throw new HttpError(400, "Paste the full link to your form, starting with https://");
  }

  const { html, platform } = await fetchPage(start);

  if (platform === "Google Forms") {
    const data = googleFormsData(html);
    if (data) {
      return {
        platform,
        text:
          "Source: Google Forms, the raw data of the public form. Question type codes are usually: " +
          "0 short answer, 1 paragraph, 2 multiple choice, 3 dropdown, 4 checkboxes, 5 linear scale, " +
          "6 section title, 7 grid, 9 date, 10 time, 13 file upload.\n" +
          data.slice(0, MAX_TEXT),
      };
    }
  }

  const text = htmlToText(html);
  const hasControls = /<(input|select|textarea)\b/i.test(html);
  if (!hasControls || text.length < 120) {
    throw new HttpError(
      422,
      `${platform} draws its forms with JavaScript, so we can't read this one from a link. Take a screenshot or save it as a PDF, then upload that instead.`,
    );
  }
  return { platform, text: `Source: ${platform}, the text of the public form page.\n${text.slice(0, MAX_TEXT)}` };
}