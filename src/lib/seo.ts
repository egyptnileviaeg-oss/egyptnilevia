import type { Metadata } from "next";
import { localeInfo, locales, type Locale } from "@/i18n/config";

/**
 * Canonical URL and hreflang alternates for a page. `pathFor` returns the path in a given language,
 * or null when the page does not exist in it (no alternate is then announced).
 */
export function alternates(locale: Locale, pathFor: (l: Locale) => string | null): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of locales) {
    const path = pathFor(l);
    if (path) languages[localeInfo[l].hreflang] = path;
  }
  const en = pathFor("en");
  if (en) languages["x-default"] = en;
  return { canonical: pathFor(locale) ?? undefined, languages };
}

/** For pages that exist in every language under the same path segment. */
export function sameInAll(locale: Locale, suffix: string): Metadata["alternates"] {
  return alternates(locale, (l) => `/${l}${suffix}`);
}

export function siteUrl(path = ""): string {
  return new URL(path, process.env.APP_URL ?? "http://localhost:3000").toString();
}

/**
 * Open Graph and X (Twitter) card fields for one page (D-071). The layout's siteName and locale are repeated
 * here because Next.js replaces, rather than merges, a parent's openGraph object.
 */
export function socialMeta(o: {
  title: string;
  description?: string | null;
  url: string;
  image?: { url: string; alt?: string | null } | null;
  type?: "website" | "article";
  siteName: string;
  locale: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const images = o.image ? [{ url: siteUrl(o.image.url), alt: o.image.alt ?? o.title, width: 1200, height: 630 }] : undefined;
  const description = o.description ?? undefined;
  return {
    openGraph: { type: o.type ?? "website", title: o.title, description, url: siteUrl(o.url), siteName: o.siteName, locale: o.locale, images },
    twitter: { card: images ? "summary_large_image" : "summary", title: o.title, description, images: images?.map((i) => i.url) },
  };
}
