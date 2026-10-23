/**
 * Cloudflare Turnstile check for public form submissions (server only).
 *
 * Needs TURNSTILE_SECRET_KEY. If it isn't set, the check is switched off and every
 * submission is allowed, so local development keeps working.
 */

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type CaptchaResult = "ok" | "missing" | "failed";

export async function verifyCaptcha(token: unknown, ip: string): Promise<CaptchaResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return "ok";

  // No token at all: reject straight away, without calling Cloudflare.
  if (typeof token !== "string" || !token || token.length > 2048) return "missing";

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "unknown") body.set("remoteip", ip);

    const res = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(5000) });
    const data = (await res.json()) as { success?: boolean };
    return data.success ? "ok" : "failed";
  } catch (err) {
    // Cloudflare unreachable or slow: let real people through rather than block every registration.
    console.error("[captcha] couldn't reach Turnstile, allowing request:", err);
    return "ok";
  }
}