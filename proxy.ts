/*
  Decides what a customer's own domain may show.   Place at: proxy.ts   (project root, next to package.json)
  On OUR address nothing changes. On any other address only published forms and the few routes they need
  are reachable; everything else (dashboard, login, admin, other APIs) answers 404.
  The page itself then checks that the domain is active and belongs to the form's workspace.
  If you already have a proxy.ts, merge this into it instead of replacing it.
*/

import { NextResponse, type NextRequest } from "next/server";
import { isCustomHost } from "./lib/domain-host";

const ALLOWED_PREFIXES = ["/_next/", "/f/", "/api/public/", "/api/geo", "/api/media/", "/api/unsubscribe/", "/unsubscribe/", "/brand/", "/fonts/"];
const ALLOWED_FILES = ["/favicon.ico", "/robots.txt", "/icon.png", "/apple-icon.png"];
const SLUG_PATH = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;

export function proxy(request: NextRequest) {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  if (!isCustomHost(host)) {
    // Our own address: send signed-out visitors of the admin area to the admin login.
    // Only checks that a session cookie exists. requireAdmin() does the real check.
    const { pathname } = request.nextUrl;
    const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
    const isPublicAdminPage = pathname === "/admin/login" || pathname === "/admin/accept";
    if (isAdminPage && !isPublicAdminPage && !request.cookies.get("__session")?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }
  const { pathname } = request.nextUrl;
  if (ALLOWED_FILES.includes(pathname) || ALLOWED_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();
  
  // https://forms.theirbrand.com/my-form  →  /f/my-form
  const match = SLUG_PATH.exec(pathname);
  if (match) {
    const url = request.nextUrl.clone();
    url.pathname = `/f/${match[1]}`;
    return NextResponse.rewrite(url);
  }

  return new NextResponse("Not found", { status: 404 });
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };