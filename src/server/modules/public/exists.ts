import "server-only";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { LEGAL_SLUGS } from "./constants";

/**
 * Existence checks used by the proxy before a public detail page renders (D-035). Pages stream from a
 * prerendered shell, so once rendering starts the status is already 200; checking here first lets an
 * unknown or unpublished address answer with a real 404. Each check is one indexed lookup.
 * Visibility rules match `queries.ts`: published record, published translation in this language.
 */
const CMS_PAGES = ["about", "heritage", "the-nile", "deserts", "red-sea"];

export type DetailRoute =
  | { kind: "destination" | "tour" | "excursion" | "article" | "legal" | "book"; slug: string }
  | { kind: "page"; key: string };

export function matchDetailRoute(segments: string[]): DetailRoute | null {
  const [section, slug, extra] = segments;
  if (extra !== undefined) return null;
  if (slug === undefined) return CMS_PAGES.includes(section) ? { kind: "page", key: section } : null;
  const decoded = safeDecode(slug);
  if (decoded === null) return null;
  const kinds: Record<string, "destination" | "tour" | "excursion" | "article" | "legal" | "book"> = {
    destinations: "destination",
    tours: "tour",
    excursions: "excursion",
    "travel-guide": "article",
    legal: "legal",
    book: "book",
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
    case "article": {
      const n = await db.articleTranslation.count({
        where: { locale, slug: route.slug, status: "PUBLISHED", article: live },
      });
      return n > 0;
    }
  }
}
