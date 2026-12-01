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
