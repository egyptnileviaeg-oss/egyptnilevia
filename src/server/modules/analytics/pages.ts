import "server-only";
import { isLocale, type Locale } from "@/i18n/config";
import { db } from "@/server/db";

/**
 * Which public pages are counted, and what they are (D-075). The browser only sends an address; its type,
 * content and title are looked up here, so an address that is not a published page is never counted.
 * Private pages (customer area, payment links, sign-in, newsletter links) are left out on purpose.
 */
export const PAGE_TYPES = {
  home: "Homepage",
  tour: "Tour",
  excursion: "Excursion",
  cruise: "Nile cruise",
  destination: "Destination",
  category: "Category or list page",
  guide: "Travel guide",
  article: "Blog article",
  transfer: "Transfer",
  page: "Website page",
  booking: "Booking or quote form",
} as const;
export type PageType = keyof typeof PAGE_TYPES;
export const isPageType = (v: string | undefined): v is PageType => !!v && Object.hasOwn(PAGE_TYPES, v);

const CRUISES = "nile-cruises";

/** Pages without a database record. Key = address after the language. */
const STATIC: Record<string, [PageType, string]> = {
  "": ["home", "Homepage"],
  tours: ["category", "All tours"],
  excursions: ["category", "All excursions"],
  "nile-cruises": ["category", "All Nile cruises"],
  destinations: ["category", "All destinations"],
  "travel-guide": ["category", "All travel guides"],
  blog: ["category", "Blog"],
  "premium-transfers": ["category", "Premium Transfers"],
  contact: ["page", "Contact Us"],
  faq: ["page", "FAQ"],
  "how-to-pay": ["page", "How to pay"],
  "tailor-made-tours": ["page", "Tailor-made tours"],
  "tour-calendar": ["page", "Tour calendar"],
  search: ["page", "Search"],
  saved: ["page", "Saved experiences"],
  "track-booking": ["page", "Track booking"],
  "leave-a-review": ["page", "Leave a review"],
};
/** Pages written under Content → Website Pages: counted only while published. */
const CMS: Record<string, string> = {
  about: "About Us",
  heritage: "Heritage",
  "the-nile": "The Nile",
  deserts: "Deserts",
  "red-sea": "Red Sea",
  facts: "Facts",
};

export type ResolvedPage = {
  locale: Locale;
  pageKey: string;
  pageType: PageType;
  contentId: string | null;
  title: string;
  path: string;
};

/** Tours, excursions and cruises share one kind of key, so a tour moved to another type keeps its history. */
const keyOf = (type: PageType, id: string) =>
  `${type === "tour" || type === "excursion" || type === "cruise" ? "product" : type}:${id}`.slice(0, 80);

const live = { status: "PUBLISHED" as const, deletedAt: null };

function transferTypes(value: unknown): { id: string; title: string }[] {
  type Row = { id: string; values?: { status?: string }; text?: Record<string, { name?: string }> };
  return (Array.isArray(value) ? (value as Row[]) : [])
    .filter((r) => r?.id && r.values?.status === "PUBLISHED")
    .map((r) => ({ id: r.id, title: r.text?.en?.name ?? r.id }));
}
const readTransferTypes = async () =>
  transferTypes((await db.companySetting.findUnique({ where: { key: "transfers.types" } }))?.value);

export async function resolvePage(pathname: string, category?: string | null): Promise<ResolvedPage | null> {
  let segments: string[];
  try {
    segments = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  const [locale, section = "", slug, extra] = segments;
  if (!isLocale(locale) || extra !== undefined) return null;
  const page = (pageType: PageType, id: string | null, title: string, query = ""): ResolvedPage => ({
    locale,
    pageType,
    contentId: id,
    pageKey: keyOf(pageType, id ?? (section || "home")),
    title: title.slice(0, 200),
    path: `/${segments.join("/")}${query}`.slice(0, 300),
  });

  if (slug === undefined) {
    if (Object.hasOwn(CMS, section)) {
      const t = await db.pageTranslation.findFirst({
        where: { locale, status: "PUBLISHED", page: { key: section, ...live } },
        select: { title: true },
      });
      return t && page("page", null, t.title);
    }
    if ((section === "tours" || section === "excursions") && category && category !== CRUISES) {
      const names = await db.categoryTranslation.findMany({
        where: { locale: { in: [locale, "en"] }, category: { key: category } },
        select: { locale: true, name: true, categoryId: true },
      });
      const c = names.find((n) => n.locale === locale) ?? names[0];
      if (c) return page("category", c.categoryId, c.name, `?category=${encodeURIComponent(category)}`);
    }
    return Object.hasOwn(STATIC, section) ? page(STATIC[section]![0], null, STATIC[section]![1]) : null;
  }

  const where = { locale, slug, status: "PUBLISHED" as const };
  switch (section) {
    case "tours":
    case "excursions":
    case "book":
    case "request": {
      const t = await db.productTranslation.findFirst({
        where: { ...where, product: live },
        select: {
          title: true,
          product: {
            select: {
              id: true,
              type: true,
              categories: { where: { category: { key: CRUISES } }, select: { categoryId: true } },
            },
          },
        },
      });
      if (!t) return null;
      if (section === "book" || section === "request") return page("booking", t.product.id, t.title);
      if ((t.product.type === "TOUR") !== (section === "tours")) return null;
      return page(productType(t.product), t.product.id, t.title);
    }
    case "destinations": {
      const t = await db.destinationTranslation.findFirst({
        where: { ...where, destination: live },
        select: { name: true, destinationId: true },
      });
      return t && page("destination", t.destinationId, t.name);
    }
    case "travel-guide": {
      const t = await db.travelGuideTranslation.findFirst({
        where: { ...where, guide: { status: "PUBLISHED", destination: { deletedAt: null } } },
        select: { title: true, guideId: true },
      });
      return t && page("guide", t.guideId, t.title);
    }
    case "blog": {
      const t = await db.articleTranslation.findFirst({
        where: { ...where, article: live },
        select: { title: true, articleId: true },
      });
      return t && page("article", t.articleId, t.title);
    }
    case "legal": {
      const t = await db.pageTranslation.findFirst({
        where: { locale, status: "PUBLISHED", page: { key: `legal-${slug}`, ...live } },
        select: { title: true, pageId: true },
      });
      return t && page("page", t.pageId, t.title);
    }
    case "premium-transfers": {
      const t = (await readTransferTypes()).find((x) => x.id === slug);
      return t ? page("transfer", t.id, t.title) : null;
    }
    default:
      return null;
  }
}

const productType = (p: { type: string; categories: unknown[] }): PageType =>
  p.categories.length ? "cruise" : p.type === "TOUR" ? "tour" : "excursion";

/** Page lookups repeat for every visitor, so answers (also "not a page") are kept for five minutes. */
const TTL = 5 * 60_000;
const MAX = 3000;
const cache = new Map<string, { until: number; page: ResolvedPage | null }>();
export async function resolvePageCached(pathname: string, category?: string | null) {
  const key = `${pathname}|${category ?? ""}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.page;
  const page = await resolvePage(pathname, category);
  cache.delete(key);
  if (cache.size >= MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, { until: Date.now() + TTL, page });
  return page;
}
export const clearPageCache = () => cache.clear();

export type InventoryItem = { pageKey: string; pageType: PageType; title: string };

/** Every page that can be counted right now, with its English title, so reports can also list pages nobody opened. */
export async function pageInventory(): Promise<InventoryItem[]> {
  const published = { where: { status: "PUBLISHED" as const } };
  const [products, destinations, guides, articles, pages, categories, transfers] = await Promise.all([
    db.product.findMany({
      where: live,
      select: {
        id: true,
        type: true,
        code: true,
        categories: { where: { category: { key: CRUISES } }, select: { categoryId: true } },
        translations: { ...published, select: { locale: true, title: true } },
      },
    }),
    db.destination.findMany({
      where: live,
      select: { id: true, translations: { ...published, select: { locale: true, name: true } } },
    }),
    db.travelGuide.findMany({
      where: { status: "PUBLISHED", destination: { deletedAt: null } },
      select: { id: true, translations: { ...published, select: { locale: true, title: true } } },
    }),
    db.article.findMany({
      where: live,
      select: { id: true, translations: { ...published, select: { locale: true, title: true } } },
    }),
    db.page.findMany({
      where: { ...live, OR: [{ key: { in: Object.keys(CMS) } }, { key: { startsWith: "legal-" } }] },
      select: { id: true, key: true, translations: { ...published, select: { locale: true, title: true } } },
    }),
    db.categoryTranslation.findMany({ where: { locale: "en" }, select: { categoryId: true, name: true } }),
    readTransferTypes(),
  ]);
  const out: InventoryItem[] = Object.entries(STATIC).map(([section, [pageType, title]]) => ({
    pageKey: `${pageType}:${section || "home"}`,
    pageType,
    title,
  }));
  const add = (pageType: PageType, id: string, names: { locale: string; title: string }[]) => {
    const t = names.find((x) => x.locale === "en") ?? names[0];
    if (t) out.push({ pageKey: keyOf(pageType, id), pageType, title: t.title });
  };
  for (const p of products) add(productType(p), p.id, p.translations);
  for (const d of destinations)
    add("destination", d.id, d.translations.map((t) => ({ locale: t.locale, title: t.name })));
  for (const g of guides) add("guide", g.id, g.translations);
  for (const a of articles) add("article", a.id, a.translations);
  for (const p of pages) add("page", Object.hasOwn(CMS, p.key) ? p.key : p.id, p.translations);
  for (const c of categories) out.push({ pageKey: `category:${c.categoryId}`, pageType: "category", title: c.name });
  for (const t of transfers) out.push({ pageKey: `transfer:${t.id}`.slice(0, 80), pageType: "transfer", title: t.title });
  return out;
}

/** English titles of the forms, which are named after their tour. */
export async function bookingTitles(ids: string[]) {
  const rows = ids.length
    ? await db.productTranslation.findMany({
        where: { locale: "en", productId: { in: ids } },
        select: { productId: true, title: true },
      })
    : [];
  return new Map(rows.map((r) => [`booking:${r.productId}`, r.title]));
}
