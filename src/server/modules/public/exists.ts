import "server-only";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { LEGAL_SLUGS } from "./constants";
import { pickTranslation } from "./queries";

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
      const row = await db.companySetting.findUnique({ where: { key: "transfers.types" } });
      const types = (Array.isArray(row?.value) ? row.value : []) as {
        id?: string;
        values?: { status?: string };
        text?: unknown;
      }[];
      const type = types.find((x) => x?.id === route.slug && x.values?.status === "PUBLISHED");
      return !!type && !!pickTranslation<{ name?: string }>(type.text, locale)?.name;
    }
    case "article": {
      const n = await db.articleTranslation.count({
        where: { locale, slug: route.slug, status: "PUBLISHED", article: live },
      });
      return n > 0;
    }
  }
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
