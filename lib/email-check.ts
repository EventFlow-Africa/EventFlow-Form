/*
  Checks that an email address could really exist, before an account is created:
  the writing is right, and the part after the @ is a real domain that can receive mail.
  Place at: lib/email-check.ts   (server only)
*/

import { promises as dns } from "node:dns";

export type EmailCheck = { ok: true } | { ok: false; message: string };

const SYNTAX = /^[^\s@,;<>()[\]\\]{1,64}@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)$/;

/** Common typos of the big providers. */
const TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmaill.com": "gmail.com", "gamil.com": "gmail.com",
  "gnail.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmal.com": "gmail.com",
  "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com", "yahoo.con": "yahoo.com", "yhoo.com": "yahoo.com",
  "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.con": "hotmail.com",
  "outlok.com": "outlook.com", "outlook.con": "outlook.com", "iclod.com": "icloud.com", "icloud.con": "icloud.com",
};

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), ms))]);

/** Big providers: always fine, no lookup needed. */
const KNOWN = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com", "outlook.com", "hotmail.com", "hotmail.co.uk", "live.com",
  "msn.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "zoho.com", "mail.com", "gmx.com",
]);

/** Can this server look up domains at all? If not, we must not blame the person's address. */
let resolverOk: { at: number; ok: boolean } | null = null;
async function resolverWorks(): Promise<boolean> {
  if (resolverOk && Date.now() - resolverOk.at < 5 * 60_000) return resolverOk.ok;
  let ok = false;
  try {
    ok = (await withTimeout(dns.resolveMx("gmail.com"), 3000)).length > 0;
  } catch {
    ok = false;
  }
  resolverOk = { at: Date.now(), ok };
  return ok;
}

/** true = the domain can get mail, false = it can't, null = we couldn't tell (so we don't block the person). */
async function domainReceivesMail(domain: string): Promise<boolean | null> {
  try {
    const mx = await withTimeout(dns.resolveMx(domain), 3000);
    if (mx.length === 0) throw Object.assign(new Error("none"), { code: "ENODATA" });
    // "Null MX" (a single "." record) means: this domain never receives email.
    if (mx.length === 1 && (mx[0].exchange === "" || mx[0].exchange === ".")) return false;
    return true;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== "ENOTFOUND" && code !== "ENODATA") return null; // timeout, server trouble: don't block
  }
  // No mail records. Mail can still be delivered to the domain's own address, so look for that.
  try {
    const a = await withTimeout(dns.resolve4(domain), 3000);
    if (a.length) return true;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== "ENOTFOUND" && code !== "ENODATA") return null;
  }
  try {
    const a6 = await withTimeout(dns.resolve6(domain), 3000);
    if (a6.length) return true;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== "ENOTFOUND" && code !== "ENODATA") return null;
  }
  return false;
}

export async function checkEmail(input: string): Promise<EmailCheck> {
  const email = input.trim();
  const m = SYNTAX.exec(email);
  if (!m || email.length > 254 || /\.\./.test(email) || email.startsWith(".") || email.split("@")[0].endsWith(".")) {
    return { ok: false, message: "Enter a valid email address." };
  }
  const domain = m[1].toLowerCase();
  const tld = domain.split(".").pop() ?? "";
  if (!/^[a-z]{2,24}$/.test(tld) && !/^xn--[a-z0-9-]+$/.test(tld)) {
    return { ok: false, message: "Enter a valid email address." };
  }

  const typo = TYPOS[domain];
  if (typo) {
    return { ok: false, message: `Did you mean ${email.split("@")[0]}@${typo}? Check your email address.` };
  }

  if (KNOWN.has(domain)) return { ok: true };

  const receives = await domainReceivesMail(domain);
  // "Not found" only counts if our own lookups are working (checked with a domain that surely exists).
  if (receives === false && (await resolverWorks())) {
    return { ok: false, message: `We couldn't find "${domain}". Check the part after the @ for typos.` };
  }
  return { ok: true };
}