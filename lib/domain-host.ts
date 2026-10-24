/*
  Pure helpers for custom-domain addresses. No database and no server-only code, so the proxy can use them.
  Place at: lib/domain-host.ts
*/

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const stripWww = (h: string) => h.replace(/^www\./, "");
const stripPort = (h: string) => h.replace(/:\d+$/, "");

/** The address of our own app, from NEXT_PUBLIC_APP_URL (without port). */
export function appHost(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").hostname.toLowerCase();
  } catch {
    return "localhost";
  }
}

/** True for our own app addresses: the main domain (with or without www), localhost and *.vercel.app previews. */
export function isOwnHost(raw: string): boolean {
  const host = stripPort(raw.trim().toLowerCase());
  return (
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".vercel.app") ||
    stripWww(host) === stripWww(appHost())
  );
}

/** Any other address is treated as a customer's own domain. */
export const isCustomHost = (raw: string) => !isOwnHost(raw);

/** "https://Forms.Brand.com/page" → "forms.brand.com" */
export function normalizeHostname(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
}

/** A message people can read when the address isn't allowed, or null when it is fine. Subdomains only. */
export function checkHostname(host: string): string | null {
  if (!host) return "Enter your domain, for example forms.yourbrand.com.";
  if (host.length > 253) return "That address is too long.";
  const labels = host.split(".");
  if (!labels.every((l) => LABEL.test(l))) return "Use only letters, numbers and hyphens, for example forms.yourbrand.com.";
  const tld = labels[labels.length - 1];
  if (tld.length < 2 || /^\d+$/.test(tld)) return "Enter a domain name, not an IP address.";
  if (labels.length < 3) {
    return "Use a subdomain such as forms.yourbrand.com. Main domains like yourbrand.com aren't supported yet.";
  }
  const app = stripWww(appHost());
  if (isOwnHost(host) || host === app || host.endsWith(`.${app}`)) return "That address belongs to EventFlow Forms.";
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".test")) return "Enter a real, public domain.";
  return null;
}