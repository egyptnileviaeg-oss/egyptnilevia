import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "@/i18n/config";
import { localeFromPathname, negotiateLocale } from "@/i18n/negotiate";
import { detailExists, matchDetailRoute } from "@/server/modules/public/exists";

/**
 * Locale routing for the public site and customer portal (D-006).
 * `/dashboard` and `/api` are not locale-prefixed.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const locale = localeFromPathname(pathname);
  if (locale) return (await missingDetail(request, locale)) ?? NextResponse.next();

  const negotiated = negotiateLocale(
    request.headers.get("accept-language"),
    request.cookies.get(LOCALE_COOKIE)?.value,
  );
  const url = request.nextUrl.clone();
  url.pathname = `/${negotiated}${pathname === "/" ? "" : pathname}`;
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Vary", "Accept-Language, Cookie");
  return response;
}

/**
 * Detail pages stream from a prerendered shell, so their status is fixed at 200 once rendering starts.
 * An address whose record does not exist (or is not published in this language) is rewritten to the
 * localized 404 page here, before rendering, so it answers with a real 404 status (D-035).
 * If the check itself fails (database unavailable), the request continues and the page decides.
 */
async function missingDetail(
  request: NextRequest,
  locale: NonNullable<ReturnType<typeof localeFromPathname>>,
) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const route = matchDetailRoute(request.nextUrl.pathname.split("/").filter(Boolean).slice(1));
  if (!route) return null;
  try {
    if (await detailExists(locale, route)) return null;
  } catch {
    return null;
  }
  return NextResponse.rewrite(new URL(`/${locale}/not-found`, request.url));
}

export const config = {
  matcher: [
    // Everything except Next internals, API, dashboard, and files with an extension (icons, images, robots.txt…).
    "/((?!_next/|api/|dashboard(?:/|$)|.*\\.[\\w]+$).*)",
  ],
};
