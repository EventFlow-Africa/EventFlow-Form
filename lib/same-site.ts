/*
  Refuses requests that come from another website. Place at: lib/same-site.ts
  Browsers always send an Origin header on a POST, so a missing or different one is rejected.
*/
export function isSameSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let host = "";
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set<string>();
  const own = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (own) allowed.add(own);
  try {
    if (process.env.NEXT_PUBLIC_APP_URL) allowed.add(new URL(process.env.NEXT_PUBLIC_APP_URL).host);
  } catch {
    /* ignore a badly written setting */
  }
  return allowed.has(host);
}