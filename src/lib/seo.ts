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

/** The site-wide share picture (src/app/[locale]/opengraph-image.jpg). */
const defaultImage = (hreflang: string) => {
  const l = locales.find((x) => localeInfo[x].hreflang === hreflang) ?? "en";
  return { url: siteUrl(`/${l}/opengraph-image.jpg`), alt: "Egypt Nilevia", width: 1200, height: 630 };
};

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
  // Without its own photo a page shares the site's picture: its openGraph object replaces the layout's.
  const images = [
    o.image ? { url: siteUrl(o.image.url), alt: o.image.alt || o.title } : defaultImage(o.locale),
  ];
  const description = o.description ?? undefined;
  return {
    openGraph: {
      type: o.type ?? "website",
      title: o.title,
      description,
      url: siteUrl(o.url),
      siteName: o.siteName,
      locale: o.locale,
      images,
    },
    twitter: { card: "summary_large_image", title: o.title, description, images: images.map((i) => i.url) },
  };
}

/** Google cuts titles at roughly this width; the site name is dropped when it would push a title past it. */
const TITLE_LIMIT = 62;
const DESCRIPTION_LIMIT = 160;

/** The page title, with the layout's " · site name" ending only when both fit in a search result (D-073). */
export function fitTitle(title: string, siteName: string): Metadata["title"] {
  return title.includes(siteName) || `${title} · ${siteName}`.length > TITLE_LIMIT
    ? { absolute: title }
    : title;
}

/** Joins whole sentences while they fit, so a search description never ends in the middle of one. */
export function joinDescription(
  parts: (string | null | undefined)[],
  limit = DESCRIPTION_LIMIT,
): string | undefined {
  let out = "";
  for (const raw of parts) {
    const part = raw?.replace(/\s+/g, " ").trim();
    if (!part) continue;
    const sentence = /[.!?。！？؟…]$/.test(part)
      ? part
      : `${part}${/\p{Script=Han}/u.test(part) ? "。" : "."}`;
    if (!out) out = sentence;
    else if (out.length + 1 + sentence.length <= limit)
      out += /[。！？]$/.test(out) ? sentence : ` ${sentence}`;
  }
  return out || undefined;
}

/**
 * Adds the place to a title that does not name it yet ("Dune Buggy Safari" → "Dune Buggy Safari, Hurghada").
 * The comparison uses the start of the name, because languages such as Russian and Turkish change its ending.
 */
export function withPlace(title: string, place: string | null | undefined): string {
  if (!place) return title;
  // French, Italian and Spanish city names lose their article after a preposition ("Le Caire" → "au Caire").
  const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
  const name = norm(place).replace(/^(le|la|il|el) /, "");
  const stem = name.slice(0, Math.max(4, name.length - 2));
  if (norm(title).includes(stem)) return title;
  const full = `${title}, ${place}`;
  return full.length > TITLE_LIMIT ? title : full;
}

/** Metadata for the fixed list and information pages, which exist in every language. */
export function pageMeta(o: {
  locale: Locale;
  siteName: string;
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title: fitTitle(o.title, o.siteName),
    description: o.description,
    alternates: sameInAll(o.locale, o.path),
    ...socialMeta({ ...o, url: `/${o.locale}${o.path}`, locale: localeInfo[o.locale].hreflang }),
  };
}

/**
 * Pages 2, 3… of a list have their own canonical address, so search engines follow them to every item.
 * Filtered, sorted and searched views keep pointing at the plain list.
 */
export function pagedMeta(
  meta: Metadata,
  o: { locale: Locale; path: string; page: number; filtered: boolean; label: string },
): Metadata {
  if (o.page < 2 || o.filtered) return meta;
  const title = typeof meta.title === "string" ? meta.title : (meta.title as { absolute: string }).absolute;
  return {
    ...meta,
    title: { absolute: `${title} (${o.label})` },
    alternates: { canonical: `/${o.locale}${o.path}?page=${o.page}` },
  };
}
