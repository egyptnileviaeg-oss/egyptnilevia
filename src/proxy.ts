import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "@/i18n/config";
import { localeFromPathname, negotiateLocale } from "@/i18n/negotiate";
import { matchPortalRoute, portalRecordVisible } from "@/server/modules/customer/exists";
import { detailExists, listPageExists, matchDetailRoute, matchListPage, movedTo, storedRedirect } from "@/server/modules/public/exists";

/**
 * Locale routing for the public site and customer portal (D-006).
 * `/dashboard` and `/api` are not locale-prefixed.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const toMainHost = otherHostVariant(request);
  if (toMainHost) return NextResponse.redirect(toMainHost, 301);
  if (/^\/google[a-z0-9]{8,40}\.html$/.test(pathname)) {
    const url = new URL("/api/search-console", request.url);
    url.searchParams.set("file", pathname.slice(1));
    return NextResponse.rewrite(url);
  }
  const locale = localeFromPathname(pathname);
  // Agents asking for Markdown get the llms.txt summary instead of the homepage HTML.
  if (
    (pathname === "/" || pathname === `/${locale}`) &&
    (request.headers.get("accept") ?? "").includes("text/markdown")
  )
    return NextResponse.rewrite(new URL("/llms.txt", request.url));
  // Journal theme filters moved with the articles from /travel-guide to /blog (D-064).
  if (locale && pathname === `/${locale}/travel-guide` && request.nextUrl.searchParams.has("category")) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/blog`;
    return NextResponse.redirect(url, 301);
  }
  if (locale) return (await missingDetail(request, locale)) ?? NextResponse.next();

  // Old addresses without a language (for example from a previous website) can be sent anywhere
  // from Dashboard → SEO → Redirect Manager (D-066).
  if (pathname !== "/" && request.method === "GET") {
    const target = await storedRedirect(pathname).catch(() => null);
    if (target) return NextResponse.redirect(new URL(target, request.url), 301);
  }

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
 * www and bare domain answer the same pages; search engines should only ever see the host in APP_URL,
 * so the other spelling 301s to it, keeping path and query (Search Console listed www pages as duplicates).
 * Only the www/no-www pair is redirected: any other host (Hostinger's internal address, localhost) is left alone.
 */
function otherHostVariant(request: NextRequest): URL | null {
  const main = mainUrl();
  if (!main) return null;
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  if (!host || host === main.hostname || host.replace(/^www\./, "") !== main.hostname.replace(/^www\./, ""))
    return null;
  return new URL(request.nextUrl.pathname + request.nextUrl.search, main.origin);
}

function mainUrl(): URL | null {
  try {
    return process.env.APP_URL ? new URL(process.env.APP_URL) : null;
  } catch {
    return null;
  }
}

/**
 * Detail pages stream from a prerendered shell, so their status is fixed at 200 once rendering starts.
 * An address whose record does not exist (or is not published in this language) is rewritten to the
 * localized 404 page here, before rendering, so it answers with a real 404 status (D-035).
 * Customer portal detail pages (a booking or support request) get the same treatment for records that
 * are not the signed-in customer's own.
 * Page numbers past the end of a list are treated as missing too (D-079).
 * If the check itself fails (database unavailable), the request continues and the page decides.
 */
async function missingDetail(
  request: NextRequest,
  locale: NonNullable<ReturnType<typeof localeFromPathname>>,
) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const segments = request.nextUrl.pathname.split("/").filter(Boolean).slice(1);
  const route = matchDetailRoute(segments);
  const list = route ? null : matchListPage(segments, request.nextUrl.searchParams);
  const portal = route || list ? null : matchPortalRoute(segments);
  if (!route && !list && !portal) return null;
  try {
    if (list) {
      if (await listPageExists(locale, list)) return null;
      return NextResponse.rewrite(new URL(`/${locale}/not-found`, request.url));
    }
    if (route ? await detailExists(locale, route) : await portalRecordVisible(request.headers, portal!))
      return null;
    const target = route ? await movedTo(locale, route, request.nextUrl.pathname) : null;
    if (target) return NextResponse.redirect(new URL(target, request.url), 301);
  } catch {
    return null;
  }
  return NextResponse.rewrite(new URL(`/${locale}/not-found`, request.url));
}

export const config = {
  matcher: [
    // Everything except Next internals, API, dashboard, and files with an extension (icons, images, robots.txt…).
    "/((?!_next/|api/|dashboard(?:/|$)|.*\\.[\\w]+$).*)",
    // Google Search Console verification file (Settings → Integrations).
    "/:file(google[a-z0-9]+\\.html)",
  ],
};
