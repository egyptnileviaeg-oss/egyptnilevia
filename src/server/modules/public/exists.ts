import "server-only";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { PAGE_SIZE } from "./catalogue";
import { BLOG_PAGE_SIZE, LEGAL_SLUGS } from "./constants";
import { articleVisible, pickTranslation, productVisible } from "./queries";

/**
 * Existence checks used by the proxy before a public detail page renders (D-035). Pages stream from a
 * prerendered shell, so once rendering starts the status is already 200; checking here first lets an
 * unknown or unpublished address answer with a real 404. Each check is one indexed lookup.
 * Visibility rules match `queries.ts`: published record, published translation in this language.
 */
const CMS_PAGES = ["about", "heritage", "the-nile", "deserts", "red-sea", "facts"];

export type DetailRoute =
  | { kind: "destination" | "tour" | "excursion" | "article" | "guide" | "legal" | "book" | "transfer"; slug: string }
  | { kind: "page"; key: string };

export function matchDetailRoute(segments: string[]): DetailRoute | null {
  const [section, slug, extra] = segments;
  if (extra !== undefined) return null;
  if (slug === undefined) return CMS_PAGES.includes(section) ? { kind: "page", key: section } : null;
  const decoded = safeDecode(slug);
  if (decoded === null) return null;
  const kinds: Record<string, Exclude<DetailRoute["kind"], "page">> = {
    destinations: "destination",
    tours: "tour",
    excursions: "excursion",
    "travel-guide": "guide",
    blog: "article",
    legal: "legal",
    book: "book",
    request: "book",
    "premium-transfers": "transfer",
  };
  return kinds[section] ? { kind: kinds[section], slug: decoded } : null;
}

function safeDecode(s: string): string | null {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
}

const live = { status: "PUBLISHED" as const, deletedAt: null };

export async function detailExists(locale: Locale, route: DetailRoute): Promise<boolean> {
  switch (route.kind) {
    case "legal":
      // Known legal pages always answer: before legal review they explain that the text is pending.
      return (LEGAL_SLUGS as readonly string[]).includes(route.slug);
    case "page": {
      const n = await db.pageTranslation.count({
        where: { locale, status: "PUBLISHED", page: { key: route.key, ...live } },
      });
      return n > 0;
    }
    case "destination": {
      const n = await db.destinationTranslation.count({
        where: { locale, slug: route.slug, status: "PUBLISHED", destination: live },
      });
      return n > 0;
    }
    case "book": {
      const n = await db.productTranslation.count({
        where: { locale, slug: route.slug, status: "PUBLISHED", product: live },
      });
      return n > 0;
    }
    case "tour":
    case "excursion": {
      const n = await db.productTranslation.count({
        where: {
          locale,
          slug: route.slug,
          status: "PUBLISHED",
          product: { ...live, type: route.kind === "tour" ? "TOUR" : "EXCURSION" },
        },
      });
      return n > 0;
    }
    case "guide": {
      const n = await db.travelGuideTranslation.count({
        where: { locale, slug: route.slug, status: "PUBLISHED", guide: { status: "PUBLISHED", destination: { deletedAt: null } } },
      });
      return n > 0;
    }
    case "transfer": {
      // Transfer types are a JSON setting; same rule as readTransfers: published, with a name in this language.
      return (await transferLocales(route.slug)).includes(locale);
    }
    case "article": {
      const n = await db.articleTranslation.count({
        where: { locale, slug: route.slug, status: "PUBLISHED", article: live },
      });
      return n > 0;
    }
  }
}

/** The languages a published transfer type has a name in. */
async function transferLocales(id: string): Promise<Locale[]> {
  const row = await db.companySetting.findUnique({ where: { key: "transfers.types" } });
  const types = (Array.isArray(row?.value) ? row.value : []) as {
    id?: string;
    values?: { status?: string };
    text?: unknown;
  }[];
  const type = types.find((x) => x?.id === id && x.values?.status === "PUBLISHED");
  return type ? locales.filter((l) => !!pickTranslation<{ name?: string }>(type.text, l)?.name) : [];
}

export type ListPage = { section: "tours" | "excursions" | "nile-cruises" | "blog"; page: number };

const LIST_SECTIONS: readonly string[] = ["tours", "excursions", "nile-cruises", "blog"] satisfies ListPage["section"][];
/** Filtered, searched and sorted views already name the plain list as canonical, so they are not checked. */
const LIST_FILTERS = ["q", "destination", "category", "duration", "min", "max", "sort"];

/** Page 2, 3… of an unfiltered list, or null for any other address. `segments` has no language. */
export function matchListPage(segments: string[], search: URLSearchParams): ListPage | null {
  const [section, extra] = segments;
  if (extra !== undefined || !LIST_SECTIONS.includes(section)) return null;
  const raw = search.get("page") ?? "";
  if (!/^\d{1,9}$/.test(raw) || Number(raw) < 2 || LIST_FILTERS.some((k) => search.get(k))) return null;
  return { section: section as ListPage["section"], page: Number(raw) };
}

/**
 * Whether a list is long enough to have this page (D-079). The lists show their last page for any higher
 * number, so without this check every number would answer 200 with the same trips and its own canonical.
 */
export async function listPageExists(locale: Locale, { section, page }: ListPage): Promise<boolean> {
  if (section === "blog") {
    const n = await db.article.count({ where: articleVisible(locale) });
    return n > (page - 1) * BLOG_PAGE_SIZE;
  }
  // Same rule as applyCatalogueFilters: cruises are tours with their own list.
  const cruise = { some: { category: { key: "nile-cruises" } } };
  const n = await db.product.count({
    where: {
      ...productVisible(locale),
      type: section === "excursions" ? "EXCURSION" : "TOUR",
      categories: section === "nile-cruises" ? cruise : { none: cruise.some },
    },
  });
  return n > (page - 1) * PAGE_SIZE;
}

/**
 * Where a missing detail address moved to (D-064): a stored redirect (a city guide whose address was
 * changed), or a journal article that lived under /travel-guide before the blog moved to /blog.
 */
export async function movedTo(locale: Locale, route: DetailRoute, requestPath?: string): Promise<string | null> {
  // Redirects added in Dashboard → SEO → Redirect Manager apply to any missing detail address (D-066).
  if (requestPath) {
    const manual = await storedRedirect(requestPath);
    if (manual) return manual;
  }
  if (route.kind === "tour" || route.kind === "excursion") return movedProduct(locale, route.slug, requestPath);
  if (route.kind === "destination") return movedDestination(locale, route.slug, requestPath);
  if (route.kind === "transfer") {
    // Not written in this language: the English page, like products and cities (D-080).
    const written = await transferLocales(route.slug);
    const to = written.includes("en") ? "en" : written[0];
    return to && to !== locale ? `/${to}/premium-transfers/${route.slug}` : null;
  }
  if (route.kind !== "guide" && route.kind !== "article") return null;
  const path = `/${locale}/${route.kind === "guide" ? "travel-guide" : "blog"}/${route.slug}`;
  const r = await db.redirect.findUnique({ where: { fromPath: path } });
  if (r?.active) {
    await db.redirect.update({ where: { id: r.id }, data: { hits: { increment: 1 } } }).catch(() => undefined);
    return r.toPath;
  }
  if (route.kind === "guide") {
    const n = await db.articleTranslation.count({ where: { locale, slug: route.slug, status: "PUBLISHED", article: live } });
    if (n > 0) return `/${locale}/blog/${route.slug}`;
  }
  return null;
}

/** An active stored redirect for this exact path, counting the hit. */
export async function storedRedirect(path: string): Promise<string | null> {
  const r = await db.redirect.findUnique({ where: { fromPath: path } });
  if (!r?.active) return null;
  await db.redirect.update({ where: { id: r.id }, data: { hits: { increment: 1 } } }).catch(() => undefined);
  return r.toPath;
}

/**
 * Trips removed from the catalogue whose place was taken by a near-identical one (D-080). Removed trips with no
 * such successor stay 404: Google treats a redirect to an unrelated page as a missing page anyway.
 */
const REPLACED_PRODUCTS: Record<string, string> = {
  "marsa-alam-glass-bottom-boat": "glass-bottom-boat-from-marsa-alam",
  "marsa-alam-nefertari-semi-submarine": "marsa-alam-nefertari",
  "marsa-alam-quad-safari": "marsa-alam-two-person-quad-safari",
  "quad-bike-sunset-bbq-and-show": "desert-safari-and-quad-bike-sunset",
};

const productSection = (type: string) => (type === "EXCURSION" ? "excursions" : "tours");

/** The language to send a visitor to: their own when the record is published in it, else English, else any. */
function bestLocale<T extends { locale: string }>(rows: T[], locale: Locale): T | undefined {
  return rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale === "en") ?? rows[0];
}

/**
 * A product address that no longer answers (D-078): the product changed between tour and excursion, its
 * address in this language changed, or it is not published in this language. If its slug still names a
 * live product in any language, 301 to that product's live page, so old links and Search Console 404s land.
 */
async function movedProduct(locale: Locale, slug: string, requestPath?: string): Promise<string | null> {
  const hits = await db.productTranslation.findMany({
    where: { slug, status: "PUBLISHED", product: live },
    select: { productId: true, locale: true },
    take: 20,
  });
  const hit = bestLocale(hits, locale);
  if (!hit) {
    const successor = Object.hasOwn(REPLACED_PRODUCTS, slug) ? REPLACED_PRODUCTS[slug] : null;
    return successor ? movedProduct(locale, successor, requestPath) : null;
  }
  const rows = await db.productTranslation.findMany({
    where: { productId: hit.productId, status: "PUBLISHED", product: live },
    select: { locale: true, slug: true, product: { select: { type: true } } },
  });
  const best = bestLocale(rows, locale);
  if (!best) return null;
  const target = `/${best.locale}/${productSection(best.product.type)}/${best.slug}`;
  return target === requestPath ? null : target;
}

/** The same for a destination (city) page. */
async function movedDestination(locale: Locale, slug: string, requestPath?: string): Promise<string | null> {
  const hit = bestLocale(
    await db.destinationTranslation.findMany({
      where: { slug, status: "PUBLISHED", destination: live },
      select: { destinationId: true, locale: true },
      take: 20,
    }),
    locale,
  );
  if (!hit) return null;
  const rows = await db.destinationTranslation.findMany({
    where: { destinationId: hit.destinationId, status: "PUBLISHED", destination: live },
    select: { locale: true, slug: true },
  });
  const best = bestLocale(rows, locale);
  if (!best) return null;
  const target = `/${best.locale}/destinations/${best.slug}`;
  return target === requestPath ? null : target;
}
