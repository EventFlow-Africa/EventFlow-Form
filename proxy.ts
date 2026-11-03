/*
  Decides what a customer's own domain may show.   Place at: proxy.ts   (project root, next to package.json)
  On OUR address nothing changes, except that signed-out visitors of the admin area are sent to the admin login.
  On any other address only published forms and the few routes they need are reachable;
  everything else (dashboard, login, admin, other APIs) answers 404.
  The page itself then checks that the domain is active and belongs to the form's workspace.
*/

import { NextResponse, type NextRequest } from "next/server";
import { isCustomHost } from "./lib/domain-host";

const ALLOWED_PREFIXES = ["/_next/", "/f/", "/api/public/", "/api/geo", "/api/media/", "/api/unsubscribe/", "/unsubscribe/", "/brand/", "/fonts/"];
const ALLOWED_FILES = ["/favicon.ico", "/robots.txt", "/icon.png", "/apple-icon.png"];
const SLUG_PATH = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;

const isAdminPath = (p: string) => p === "/admin" || p.startsWith("/admin/") || p.startsWith("/api/admin");

export function proxy(request: NextRequest) {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  const { pathname } = request.nextUrl;

  if (!isCustomHost(host)) {
    // Our own address: send signed-out visitors of the admin area to the admin login.
    // Only checks that the ADMIN cookie exists. requireAdmin() does the real check.
    const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
    const isPublicAdminPage = pathname === "/admin/login" || pathname === "/admin/accept";
    if (isAdminPage && !isPublicAdminPage && !request.cookies.get("__admin_session")?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // A customer's own domain: the admin area never exists here, whatever slug a form uses.
  if (isAdminPath(pathname)) return new NextResponse("Not found", { status: 404 });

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