import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "@/i18n/config";
import { localeFromPathname, negotiateLocale } from "@/i18n/negotiate";

/**
 * Locale routing for the public site and customer portal (D-006).
 * `/dashboard` and `/api` are not locale-prefixed.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (localeFromPathname(pathname)) return NextResponse.next();

  const locale = negotiateLocale(
    request.headers.get("accept-language"),
    request.cookies.get(LOCALE_COOKIE)?.value,
  );
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Vary", "Accept-Language, Cookie");
  return response;
}

export const config = {
  matcher: [
    // Everything except Next internals, API, dashboard, and files with an extension (icons, images, robots.txt…).
    "/((?!_next/|api/|dashboard(?:/|$)|.*\\.[\\w]+$).*)",
  ],
};
