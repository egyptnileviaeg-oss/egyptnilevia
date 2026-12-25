import "server-only";
import { db } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import type { Locale } from "@/i18n/config";
import { locales } from "@/i18n/config";
import { loadMessages } from "@/i18n/load";
import type { Messages } from "@/i18n/messages/en";
import { mediaUrl, type MediaRef } from "@/server/modules/media/urls";
import { fromPrice } from "./catalogue";

export { applyCatalogueFilters, fromPrice, PAGE_SIZE, type CatalogueFilters } from "./catalogue";

/**
 * Read models for the public website. Every query returns only published records whose translation in
 * the requested language is published: a missing translation hides the item in that language instead of
 * falling back to English (D-007). Values are plain JSON (money as strings) so results can be cached.
 * The cached, request-time wrappers live in `./index.ts`.
 */

export type LocalizedSlugs = Partial<Record<Locale, string>>;
type Json = Record<string, unknown>;

/** Reads `{ [locale]: {...} }` translation JSON columns used by smaller models. */
export function pickTranslation<T extends Json>(value: unknown, locale: Locale): T | null {
  if (!value || typeof value !== "object") return null;
  const entry = (value as Record<string, unknown>)[locale];
  if (!entry || typeof entry !== "object") return null;
  const status = (entry as Json).status;
  if (status !== undefined && status !== "PUBLISHED") return null;
  return entry as T;
}

const published = { status: "PUBLISHED" as const, deletedAt: null };
const asset = {
  select: { storageKey: true, bucket: true, translations: true, width: true, height: true, focalX: true, focalY: true },
};

type ImageRef = MediaRef & { translations: unknown; focalX?: unknown; focalY?: unknown };
/** `fallbackAlt` (the tour or city name) describes photos whose alternative text was never written. */
function image(ref: ImageRef | null | undefined, locale: Locale, fallbackAlt = "") {
  const url = mediaUrl(ref);
  if (!url || !ref) return null;
  const alt = pickTranslation<{ alt?: string }>(ref.translations, locale)?.alt || fallbackAlt;
  // Focal point chosen in the media library keeps the subject in view when the photo is cropped to fit.
  const fx = ref.focalX == null ? null : Number(ref.focalX);
  const fy = ref.focalY == null ? null : Number(ref.focalY);
  const position = fx !== null && fy !== null ? `${Math.round(fx * 100)}% ${Math.round(fy * 100)}%` : null;
  return { url, alt, width: ref.width ?? null, height: ref.height ?? null, position };
}
export type PublicImage = NonNullable<ReturnType<typeof image>>;

// ───────────── Navigation and company ─────────────

export type NavLink = { href: string; label: string };

/** Names of the site's own pages, for menu items that have no label in a language yet (D-080). */
const MENU_LABELS: Record<string, (t: Messages) => string> = {
  "/": (t) => t.nav.home,
  "/tours": (t) => t.nav.tours,
  "/excursions": (t) => t.nav.excursions,
  "/destinations": (t) => t.nav.destinations,
  "/tailor-made-tours": (t) => t.nav.tailorMade,
  "/travel-guide": (t) => t.nav.travelGuide,
  "/contact": (t) => t.footer.contact,
  "/how-to-pay": (t) => t.footer.howToPay,
  "/track-booking": (t) => t.footer.trackBooking,
  "/saved": (t) => t.footer.saved,
  "/leave-a-review": (t) => t.footer.leaveReview,
  "/search": (t) => t.footer.findExperience,
  "/faq": (t) => t.footer.faq,
  "/legal/privacy-policy": (t) => t.footer.privacy,
  "/legal/terms-of-service": (t) => t.footer.terms,
  "/legal/cookie-policy": (t) => t.footer.cookies,
  "/legal/disclaimer": (t) => t.footer.disclaimer,
  "/legal/refunds-and-cancellation": (t) => t.footer.refunds,
};

/** The same for pages written in the dashboard, which only exist in the languages they are published in. */
const PAGE_LABELS: Record<string, (t: Messages) => string> = {
  about: (t) => t.footer.ourStory,
  heritage: (t) => t.footer.heritage,
  "the-nile": (t) => t.footer.nile,
  deserts: (t) => t.footer.deserts,
  "red-sea": (t) => t.footer.redSea,
};

/**
 * Menus were written before fr, pt and tr existed, so their items have no label there and the footer lost
 * its company, support and legal links. Only a language with no entry at all uses the site's own page name;
 * an entry that is still a draft stays hidden.
 */
function menuLabel(item: { translations: unknown; linkType: string; target: string }, locale: Locale, t: Messages, pages: Set<string>) {
  const label = pickTranslation<{ label?: string }>(item.translations, locale)?.label;
  if (label) return label;
  const written = !!item.translations && typeof item.translations === "object" && locale in item.translations;
  if (written || item.linkType === "url") return null;
  const page = item.target.slice(1);
  return (pages.has(page) ? PAGE_LABELS[page] : MENU_LABELS[item.target])?.(t) ?? null;
}

export async function readMenus(locale: Locale): Promise<Record<string, NavLink[]>> {
  const menus = await db.navigationMenu.findMany({
    include: { items: { where: { visible: true, parentId: null }, orderBy: { sortOrder: "asc" } } },
  });
  const t = await loadMessages(locale);
  const pages = await db.page.findMany({
    where: { key: { in: Object.keys(PAGE_LABELS) }, ...published, translations: { some: { locale, status: "PUBLISHED" } } },
    select: { key: true },
  });
  const pageKeys = new Set(pages.map((p) => p.key));
  const result: Record<string, NavLink[]> = {};
  for (const menu of menus) {
    result[menu.key] = menu.items.flatMap((item) => {
      const label = menuLabel(item, locale, t, pageKeys);
      if (!label) return [];
      const href =
        item.linkType === "url" ? item.target : `/${locale}${item.target === "/" ? "" : item.target}`;
      return [{ href, label }];
    });
  }
  return result;
}

export type CompanyInfo = {
  legalName: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  licence: string | null;
  extraPhones: string[];
  extraEmails: string[];
  social: { platform: string; url: string }[];
};

const lines = (v: string | null) => (v ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

export async function readCompany(locale: Locale): Promise<CompanyInfo> {
  const [settings, social] = await Promise.all([
    db.companySetting.findMany({ where: { key: { startsWith: "company." } } }),
    db.socialLink.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const get = (key: string): string | null => {
    const v = settings.find((s) => s.key === `company.${key}`)?.value;
    if (typeof v === "string") return v.trim() || null;
    if (v && typeof v === "object") {
      const localized = (v as Record<string, unknown>)[locale] ?? (v as Record<string, unknown>).en;
      return typeof localized === "string" && localized.trim() ? localized : null;
    }
    return null;
  };
  return {
    legalName: get("legalName"),
    email: get("email"),
    phone: get("phone"),
    whatsapp: get("whatsapp"),
    address: get("address"),
    licence: get("licence"),
    extraPhones: lines(get("extraPhones")),
    extraEmails: lines(get("extraEmails")),
    social: social.map((s) => ({ platform: s.platform, url: s.url })),
  };
}

// ───────────── Destinations and categories ─────────────

export type DestinationCard = {
  id: string;
  key: string;
  name: string;
  slug: string;
  intro: string | null;
  image: PublicImage | null;
  productCount: number;
  isFeatured: boolean;
};

const destinationVisible = (locale: Locale) => ({
  ...published,
  translations: { some: { locale, status: "PUBLISHED" as const } },
});

export async function readDestinations(locale: Locale): Promise<DestinationCard[]> {
  const rows = await db.destination.findMany({
    where: destinationVisible(locale),
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }],
    include: {
      translations: { where: { locale } },
      heroAsset: asset,
      primaryProducts: { where: productVisible(locale), select: { id: true } },
      products: { where: { product: productVisible(locale) }, select: { productId: true } },
    },
  });
  return rows.map((d) => {
    const t = d.translations[0];
    const ids = new Set([...d.primaryProducts.map((p) => p.id), ...d.products.map((p) => p.productId)]);
    return {
      id: d.id,
      key: d.key,
      name: t.name,
      slug: t.slug,
      intro: t.intro,
      image: image(d.heroAsset, locale, t.name),
      productCount: ids.size,
      isFeatured: d.isFeatured,
    };
  });
}

export async function readDestination(locale: Locale, slug: string) {
  const t = await db.destinationTranslation.findUnique({
    where: { locale_slug: { locale, slug } },
    include: {
      destination: {
        include: {
          heroAsset: asset,
          bannerAsset: asset,
          translations: { where: { status: "PUBLISHED" }, select: { locale: true, slug: true } },
          highlights: { orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
  if (!t || t.status !== "PUBLISHED") return null;
  const d = t.destination;
  if (d.status !== "PUBLISHED" || d.deletedAt) return null;
  const highlights = d.highlights.flatMap((h) => {
    const ht = pickTranslation<{ title?: string; text?: string }>(h.translations, locale);
    return ht?.title ? [{ id: h.id, title: ht.title, text: ht.text ?? "" }] : [];
  });
  const products = await readProductCards(locale, { where: inDestination(d.id) });
  return {
    id: d.id,
    key: d.key,
    name: t.name,
    slug: t.slug,
    intro: t.intro,
    body: t.body,
    bestTimeToVisit: t.bestTimeToVisit,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    image: image(d.heroAsset, locale, t.name),
    /** Top-banner photo: the dedicated banner upload, else the card photo. */
    banner: image(d.bannerAsset, locale, t.name) ?? image(d.heroAsset, locale, t.name),
    highlights,
    tours: products.filter((p) => p.type === "TOUR"),
    excursions: products.filter((p) => p.type === "EXCURSION"),
    slugs: Object.fromEntries(d.translations.map((x) => [x.locale, x.slug])) as LocalizedSlugs,
  };
}

export type CategoryOption = {
  key: string;
  name: string;
  slug: string;
  appliesTo: string[];
  description: string | null;
  image: PublicImage | null;
};

/** Published categories (filters and the homepage trip-category grid, D-064). */
export async function readCategories(locale: Locale): Promise<CategoryOption[]> {
  const rows = await db.category.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { sortOrder: "asc" },
    include: { translations: { where: { locale, status: "PUBLISHED" } }, coverAsset: asset },
  });
  return rows.flatMap((c) =>
    c.translations[0]
      ? [
          {
            key: c.key,
            name: c.translations[0].name,
            slug: c.translations[0].slug,
            appliesTo: Array.isArray(c.appliesTo) ? (c.appliesTo as string[]) : [],
            description: c.translations[0].description,
            image: image(c.coverAsset, locale),
          },
        ]
      : [],
  );
}

// ───────────── Products ─────────────

export function productVisible(locale: Locale) {
  return { ...published, translations: { some: { locale, status: "PUBLISHED" as const } } };
}

/**
 * The `count` items after `id`, wrapping round at the end. Every item is then suggested by the ones before it,
 * instead of every page suggesting the same first few and leaving the rest with almost no links (D-080).
 */
export function following<T extends { id: string }>(list: T[], id: string, count: number): T[] {
  const at = list.findIndex((x) => x.id === id);
  return [...list.slice(at + 1), ...list.slice(0, Math.max(at, 0))].slice(0, count);
}

const RELATED = 3;

/** Same city and type; trips based elsewhere that also visit the city only fill the gaps. */
async function readRelatedProducts(locale: Locale, p: { id: string; type: "TOUR" | "EXCURSION"; primaryDestinationId: string }) {
  const same = await db.product.findMany({
    where: { AND: [productVisible(locale), { type: p.type, primaryDestinationId: p.primaryDestinationId }] },
    orderBy: { id: "asc" },
    select: { id: true },
  });
  const ids = following(same, p.id, RELATED).map((x) => x.id);
  if (ids.length < RELATED) {
    const more = await db.product.findMany({
      where: { AND: [productVisible(locale), { type: p.type, id: { notIn: [p.id, ...ids] }, ...inDestination(p.primaryDestinationId) }] },
      orderBy: { id: "asc" },
      take: RELATED - ids.length,
      select: { id: true },
    });
    ids.push(...more.map((x) => x.id));
  }
  if (ids.length === 0) return [];
  const cards = await readProductCards(locale, { where: { id: { in: ids } } });
  return ids.flatMap((id) => cards.find((c) => c.id === id) ?? []);
}

/** Trips whose main destination is this one, or that also visit it. */
const inDestination = (destinationId: string) => ({
  OR: [{ primaryDestinationId: destinationId }, { destinations: { some: { destinationId } } }],
});

export type ProductCard = {
  id: string;
  code: string;
  type: "TOUR" | "EXCURSION";
  slug: string;
  title: string;
  summary: string | null;
  destination: { key: string; name: string } | null;
  destinationKeys: string[];
  categoryKeys: string[];
  durationMinutes: number | null;
  durationDays: number | null;
  fromPrice: string | null;
  currency: string;
  image: PublicImage | null;
  isFeatured: boolean;
  featuredOrder: number | null;
  publishedAt: string | null;
};

/** Lowest current adult (or general) price; tiers outside their validity window are ignored. */
export async function readProductCards(
  locale: Locale,
  only: { where?: Prisma.ProductWhereInput } = {},
): Promise<ProductCard[]> {
  // Only the card's own columns: the full texts and itineraries of 100+ trips are many megabytes to read.
  const rows = await db.product.findMany({
    where: { AND: [productVisible(locale), only.where ?? {}] },
    select: {
      id: true,
      code: true,
      type: true,
      durationMinutes: true,
      durationDays: true,
      baseCurrency: true,
      isFeatured: true,
      featuredOrder: true,
      publishedAt: true,
      translations: { where: { locale }, select: { slug: true, title: true, summary: true } },
      primaryDestination: {
        select: {
          key: true,
          status: true,
          translations: { where: { locale, status: "PUBLISHED" }, select: { name: true } },
        },
      },
      destinations: { select: { destination: { select: { key: true } } } },
      categories: { select: { category: { select: { key: true } } } },
      priceTiers: { select: { amount: true, paxType: true, validFrom: true, validTo: true } },
      coverAsset: asset,
    },
  });
  return rows.map((p) => {
    const t = p.translations[0];
    const dt = p.primaryDestination.translations[0];
    return {
      id: p.id,
      code: p.code,
      type: p.type,
      slug: t.slug,
      title: t.title,
      summary: t.summary,
      destination: dt && p.primaryDestination.status === "PUBLISHED" ? { key: p.primaryDestination.key, name: dt.name } : null,
      destinationKeys: [p.primaryDestination.key, ...p.destinations.map((d) => d.destination.key)],
      categoryKeys: p.categories.map((c) => c.category.key),
      durationMinutes: p.durationMinutes,
      durationDays: p.durationDays,
      fromPrice: fromPrice(p.priceTiers),
      currency: p.baseCurrency,
      image: image(p.coverAsset, locale, t.title),
      isFeatured: p.isFeatured,
      featuredOrder: p.featuredOrder,
      publishedAt: p.publishedAt?.toISOString() ?? null,
    };
  });
}

export async function readProduct(locale: Locale, type: "TOUR" | "EXCURSION", slug: string) {
  const t = await db.productTranslation.findUnique({
    where: { locale_slug: { locale, slug } },
    include: {
      product: {
        include: {
          translations: { where: { status: "PUBLISHED" }, select: { locale: true, slug: true } },
          primaryDestination: { include: { translations: { where: { locale, status: "PUBLISHED" } } } },
          categories: { include: { category: { include: { translations: { where: { locale, status: "PUBLISHED" } } } } } },
          itinerary: { orderBy: [{ dayNumber: "asc" }, { sortOrder: "asc" }] },
          priceTiers: { orderBy: { priority: "desc" } },
          pickupPoints: { orderBy: { name: "asc" } },
          gallery: { orderBy: { sortOrder: "asc" }, include: { asset: { select: { ...asset.select, kind: true, mimeType: true } } } },
          coverAsset: asset,
          reviews: {
            where: { status: "APPROVED" },
            orderBy: { createdAt: "desc" },
            take: 6,
            select: { id: true, displayName: true, country: true, rating: true, title: true, body: true, createdAt: true },
          },
        },
      },
    },
  });
  if (!t || t.status !== "PUBLISHED") return null;
  const p = t.product;
  if (p.status !== "PUBLISHED" || p.deletedAt || p.type !== type) return null;
  const dt = p.primaryDestination.translations[0];
  const faqs = await readFaqs(locale, { entityType: "product", entityId: p.id });
  const ratings = await db.review.aggregate({
    where: { productId: p.id, status: "APPROVED" },
    _avg: { rating: true },
    _count: true,
  });
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const related = await readRelatedProducts(locale, p);
  return {
    id: p.id,
    code: p.code,
    type: p.type,
    bookingMode: p.bookingMode,
    title: t.title,
    slug: t.slug,
    summary: t.summary,
    description: t.description,
    included: strings(t.included),
    excluded: strings(t.excluded),
    importantInfo: t.importantInfo,
    requirements: t.participantRequirements,
    meetingInfo: t.meetingInfo,
    cancellationPolicy: t.cancellationPolicy,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    durationMinutes: p.durationMinutes,
    durationDays: p.durationDays,
    minParticipants: p.minParticipants,
    maxParticipants: p.maxParticipants,
    minAge: p.minAge,
    currency: p.baseCurrency,
    fromPrice: fromPrice(p.priceTiers),
    destination: dt ? { key: p.primaryDestination.key, name: dt.name, slug: dt.slug } : null,
    categories: p.categories.flatMap((c) => (c.category.translations[0] ? [c.category.translations[0].name] : [])),
    itinerary: p.itinerary.flatMap((s) => {
      const st = pickTranslation<{ title?: string; text?: string }>(s.translations, locale);
      return st?.title ? [{ id: s.id, day: s.dayNumber, time: s.startTime, title: st.title, text: st.text ?? "" }] : [];
    }),
    // Pickup point names are proper names (hotels, meeting points) and are not translated.
    pickupPoints: p.pickupPoints.map((pp) => ({ id: pp.id, name: pp.name, offsetMinutes: pp.pickupTimeOffsetMin })),
    images: [image(p.coverAsset, locale, t.title), ...p.gallery.filter((g) => g.asset.kind === "IMAGE").map((g) => image(g.asset, locale, t.title))].filter(
      (x): x is PublicImage => !!x,
    ),
    videos: p.gallery.flatMap((g) => {
      const url = g.asset.kind === "VIDEO" ? mediaUrl(g.asset) : null;
      return url ? [{ url, type: g.asset.mimeType }] : [];
    }),
    reviews: p.reviews.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    rating: ratings._count > 0 ? { average: Number(ratings._avg.rating ?? 0), count: ratings._count } : null,
    faqs,
    related,
    slugs: Object.fromEntries(p.translations.map((x) => [x.locale, x.slug])) as LocalizedSlugs,
  };
}
export type ProductDetail = NonNullable<Awaited<ReturnType<typeof readProduct>>>;

// ───────────── Pages, FAQs, homepage ─────────────

export async function readPage(locale: Locale, key: string) {
  const page = await db.page.findUnique({
    where: { key },
    include: { translations: { where: { status: "PUBLISHED" } } },
  });
  if (!page || page.status !== "PUBLISHED" || page.deletedAt) return null;
  // D-067: legal texts are shown before their legal review, but marked and kept out of search results.
  const visible = page.translations;
  const t = visible.find((x) => x.locale === locale);
  if (!t) return null;
  const galleryIds = (Array.isArray(page.galleryAssetIds) ? page.galleryAssetIds : []).filter((x): x is string => typeof x === "string");
  const ids = page.heroAssetId ? [page.heroAssetId, ...galleryIds] : galleryIds;
  const assets = ids.length ? await db.mediaAsset.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, ...asset.select } }) : [];
  const pic = (id: string | null | undefined) => image(assets.find((a) => a.id === id), locale);
  return {
    key: page.key,
    template: page.template,
    hero: pic(page.heroAssetId),
    gallery: galleryIds.flatMap((id) => {
      const x = pic(id);
      return x ? [x] : [];
    }),
    title: t.title,
    body: t.body,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    linkedArticleCategoryId: page.linkedArticleCategoryId,
    reviewed: page.template !== "LEGAL" || !!t.legalReviewedAt,
    locales: visible.map((x) => x.locale as Locale),
  };
}

export type FaqItem = { id: string; question: string; answer: string };

export async function readFaqs(
  locale: Locale,
  scope: { group?: string; entityType?: string; entityId?: string } = {},
): Promise<FaqItem[]> {
  const rows = await db.faq.findMany({
    where: {
      status: "PUBLISHED",
      ...(scope.group ? { group: scope.group } : {}),
      ...(scope.entityType
        ? { assignments: { some: { entityType: scope.entityType, entityId: scope.entityId } } }
        : { assignments: { none: {} } }), // the general FAQ page shows only questions not tied to a product
    },
    orderBy: [{ group: "asc" }, { sortOrder: "asc" }],
  });
  return rows.flatMap((f) => {
    const t = pickTranslation<{ q?: string; a?: string }>(f.translations, locale);
    return t?.q && t.a ? [{ id: f.id, question: t.q, answer: t.a }] : [];
  });
}

export type HomepageSectionView = {
  id: string;
  type: string;
  settings: Json;
  copy: Record<string, string>;
};

export async function readHomepageSections(locale: Locale): Promise<HomepageSectionView[]> {
  const rows = await db.homepageSection.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } });
  return rows.flatMap((s) => {
    const copy = pickTranslation<Record<string, string>>(s.translations, locale);
    // A section without copy in this language is hidden rather than shown in English.
    if (!copy) return [];
    return [{ id: s.id, type: s.type, settings: (s.settings ?? {}) as Json, copy }];
  });
}

export type ReviewCard = {
  id: string;
  displayName: string;
  country: string | null;
  rating: number;
  title: string | null;
  body: string;
  productTitle: string | null;
};

/** Only approved reviews from real bookings; the homepage section is hidden when there are none. */
export async function readLatestReviews(locale: Locale, take = 6): Promise<ReviewCard[]> {
  const rows = await db.review.findMany({
    where: { status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take,
    include: { product: { include: { translations: { where: { locale, status: "PUBLISHED" } } } } },
  });
  return rows.map((r) => ({
    id: r.id,
    displayName: r.displayName,
    country: r.country,
    rating: r.rating,
    title: r.title,
    body: r.body,
    productTitle: r.product.translations[0]?.title ?? null,
  }));
}

// ───────────── Travel guide ─────────────

export type ArticleCategoryView = { id: string; key: string; name: string; description: string | null };

export async function readArticleCategories(locale: Locale): Promise<ArticleCategoryView[]> {
  const rows = await db.articleCategory.findMany({ orderBy: { sortOrder: "asc" } });
  return rows.flatMap((c) => {
    const t = pickTranslation<{ name?: string; description?: string }>(c.translations, locale);
    return t?.name ? [{ id: c.id, key: c.key, name: t.name, description: t.description ?? null }] : [];
  });
}

export type ArticleCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  categoryKey: string;
  readingMinutes: number | null;
  publishedAt: string | null;
  isFeatured: boolean;
  image: PublicImage | null;
};

export const articleVisible = (locale: Locale) => ({
  ...published,
  translations: { some: { locale, status: "PUBLISHED" as const } },
});

export async function readArticleCards(locale: Locale): Promise<ArticleCard[]> {
  const rows = await db.article.findMany({
    where: articleVisible(locale),
    orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
    include: { translations: { where: { locale } }, category: { select: { key: true } } },
  });
  const covers = await db.mediaAsset.findMany({
    where: { id: { in: rows.map((r) => r.coverAssetId).filter((x): x is string => !!x) }, deletedAt: null },
    select: { id: true, ...asset.select },
  });
  return rows.map((a) => {
    const t = a.translations[0];
    const cover = covers.find((c) => c.id === a.coverAssetId) ?? null;
    return {
      id: a.id,
      slug: t.slug,
      title: t.title,
      excerpt: t.excerpt,
      categoryKey: a.category.key,
      readingMinutes: a.readingMinutes,
      publishedAt: a.publishedAt?.toISOString() ?? null,
      isFeatured: a.isFeatured,
      image: image(cover, locale),
    };
  });
}

export async function readArticle(locale: Locale, slug: string) {
  const t = await db.articleTranslation.findUnique({
    where: { locale_slug: { locale, slug } },
    include: {
      article: {
        include: {
          author: { select: { name: true } },
          category: true,
          ogAsset: asset,
          tags: { include: { tag: true } },
          translations: { where: { status: "PUBLISHED" }, select: { locale: true, slug: true } },
        },
      },
    },
  });
  if (!t || t.status !== "PUBLISHED") return null;
  const a = t.article;
  if (a.status !== "PUBLISHED" || a.deletedAt) return null;
  const category = pickTranslation<{ name?: string }>(a.category.translations, locale)?.name ?? null;
  const cards = await readArticleCards(locale);
  const related = following(cards.filter((c) => c.categoryKey === a.category.key), a.id, RELATED);
  const cover = cards.find((c) => c.id === a.id)?.image ?? null;
  return {
    id: a.id,
    title: t.title,
    slug: t.slug,
    excerpt: t.excerpt,
    body: t.body,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    canonicalUrl: t.canonicalUrl,
    noindex: t.noindex,
    ogImage: image(a.ogAsset, locale),
    author: a.author?.name ?? null,
    category: category ? { key: a.category.key, name: category } : null,
    tags: a.tags.flatMap((x) => {
      const tt = pickTranslation<{ name?: string }>(x.tag.translations, locale);
      return tt?.name ? [tt.name] : [];
    }),
    readingMinutes: a.readingMinutes,
    publishedAt: a.publishedAt?.toISOString() ?? null,
    updatedAt: a.updatedAt.toISOString(),
    image: cover,
    related,
    slugs: Object.fromEntries(a.translations.map((x) => [x.locale, x.slug])) as LocalizedSlugs,
  };
}

// ───────────── Payment methods (How to pay) ─────────────

export async function readEnabledPaymentMethods(locale: Locale) {
  const rows = await db.paymentMethod.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } });
  return rows.flatMap((m) => {
    // Payment details fall back to English, like the booking form and the pay page.
    const t =
      pickTranslation<{ label?: string; instructions?: string }>(m.translations, locale) ??
      pickTranslation<{ label?: string; instructions?: string }>(m.translations, "en");
    return t?.label ? [{ code: m.code, label: t.label, instructions: t.instructions ?? "" }] : [];
  });
}

// ───────────── Sitemap ─────────────

export async function readSitemapEntries() {
  const [destinations, products, articles, pages, hidden] = await Promise.all([
    db.destinationTranslation.findMany({
      where: { status: "PUBLISHED", destination: published },
      select: { locale: true, slug: true, destinationId: true, updatedAt: true },
    }),
    db.productTranslation.findMany({
      where: { status: "PUBLISHED", product: published },
      select: { locale: true, slug: true, productId: true, updatedAt: true, product: { select: { type: true, coverAsset: { select: { storageKey: true, bucket: true } } } } },
    }),
    db.articleTranslation.findMany({
      where: { status: "PUBLISHED", noindex: false, canonicalUrl: null, article: published },
      select: { locale: true, slug: true, articleId: true, article: { select: { updatedAt: true } } },
    }),
    db.page.findMany({
      where: published,
      select: {
        key: true,
        template: true,
        updatedAt: true,
        translations: { where: { status: "PUBLISHED" }, select: { locale: true, legalReviewedAt: true } },
      },
    }),
    // Pages marked noindex, or pointing at another address, in their search settings.
    db.seoOverride.findMany({
      where: { OR: [{ noindex: true }, { canonicalUrl: { not: null } }] },
      select: { entityType: true, entityId: true, locale: true },
    }),
  ]);
  const skip = new Set(hidden.map((h) => `${h.entityType}:${h.entityId}:${h.locale}`));
  const listed = (type: string, id: string, locale: string) => !skip.has(`${type}:${id}:${locale}`);
  return {
    hiddenGuides: hidden.filter((h) => h.entityType === "guide").map((h) => `${h.entityId}:${h.locale}`),
    destinations: destinations.filter((d) => listed("destination", d.destinationId, d.locale)).map((d) => ({ group: d.destinationId, locale: d.locale as Locale, slug: d.slug, updatedAt: d.updatedAt })),
    products: products.filter((p) => listed("product", p.productId, p.locale)).map((p) => ({
      group: p.productId,
      locale: p.locale as Locale,
      slug: p.slug,
      type: p.product.type,
      image: mediaUrl(p.product.coverAsset),
      updatedAt: p.updatedAt,
    })),
    articles: articles.filter((a) => listed("article", a.articleId, a.locale)).map((a) => ({ group: a.articleId, locale: a.locale as Locale, slug: a.slug, updatedAt: a.article.updatedAt })),
    pages: pages.map((p) => ({
      key: p.key,
      template: p.template,
      updatedAt: p.updatedAt,
      locales: p.translations
        .filter((t) => p.template !== "LEGAL" || t.legalReviewedAt)
        .map((t) => t.locale as Locale)
        .filter((l) => locales.includes(l)),
    })),
  };
}

// ───────────── Testimonials, reels and banners (Phase 7) ─────────────

export type TestimonialCard = { id: string; quote: string; author: string; country: string | null; image: PublicImage | null };

export async function readTestimonials(locale: Locale, take = 6): Promise<TestimonialCard[]> {
  const rows = await db.testimonial.findMany({
    where: { status: "PUBLISHED", locale },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    take,
  });
  const ids = rows.flatMap((r) => (r.assetId ? [r.assetId] : []));
  const found = ids.length
    ? await db.mediaAsset.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, ...asset.select } })
    : [];
  const map = new Map(found.map((a) => [a.id, a]));
  return rows.map((r) => ({
    id: r.id,
    quote: r.quote,
    author: r.author,
    country: r.country,
    image: r.assetId ? image(map.get(r.assetId), locale) : null,
  }));
}

export type ReelCard = { id: string; title: string; poster: PublicImage | null; video: string | null; embed: string | null; socialUrl: string | null };

export async function readReels(
  locale: Locale,
  take = 6,
  embedFor: (url: string) => string | null,
  place: "home" | "about" = "home",
): Promise<ReelCard[]> {
  const rows = await db.reel.findMany({ where: { status: "PUBLISHED", featureOn: { in: [place, "both"] } }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: take * 2 });
  const ids = rows.flatMap((r) => [r.posterAssetId, r.videoAssetId].filter((x): x is string => !!x));
  const found = ids.length
    ? await db.mediaAsset.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, mimeType: true, ...asset.select } })
    : [];
  const map = new Map(found.map((a) => [a.id, a]));
  return rows
    .flatMap((r) => {
      // Uploaded videos need no title; a title, where one exists, still shows in its language.
      const title = pickTranslation<{ title?: string }>(r.translations, locale)?.title ?? "";
      const video = r.videoAssetId ? mediaUrl(map.get(r.videoAssetId)) : null;
      const embed = r.embedUrl ? embedFor(r.embedUrl) : null;
      if (!video && !embed) return [];
      return [{ id: r.id, title, poster: r.posterAssetId ? image(map.get(r.posterAssetId), locale) : null, video, embed, socialUrl: r.socialUrl }];
    })
    .slice(0, take);
}

export type BannerView = { id: string; text: string; linkLabel: string | null; href: string | null };

/** The newest published banner whose dates include today (UTC dates, inclusive). */
export async function readBanner(locale: Locale): Promise<BannerView | null> {
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  const rows = await db.banner.findMany({
    where: {
      status: "PUBLISHED",
      placement: "top",
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: today } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: today } }] }],
    },
    orderBy: { id: "desc" },
  });
  for (const b of rows) {
    const t = pickTranslation<{ text?: string; linkLabel?: string; href?: string }>(b.translations, locale);
    if (!t?.text) continue;
    const href = t.href ? (t.href.startsWith("/") ? `/${locale}${t.href}` : t.href) : null;
    return { id: b.id, text: t.text, linkLabel: t.linkLabel && href ? t.linkLabel : null, href };
  }
  return null;
}

// ───────────── Premium Transfers ─────────────

type TransferRow = { id: string; values?: Record<string, string>; text?: unknown; sortOrder?: number };
export type TransferCategory = { id: string; name: string; description: string; image: PublicImage | null };
export type TransferVehicle = TransferCategory & {
  category: string;
  photos: PublicImage[];
  video: string | null;
  videos: string[];
  passengers: number | null;
  luggage: number | null;
  features: string[];
};
export type TransferType = TransferCategory & { photos: PublicImage[]; videos: string[] };
export type TransferService = TransferType & { type: string | null; mode: "car" | "bus" | "air" | null };
export type TransfersView = { categories: TransferCategory[]; vehicles: TransferVehicle[]; services: TransferService[]; types: TransferType[] };

/** Premium Transfers lists (kept as JSON settings, edited under Content): published items in this language only. */
export async function readTransfers(locale: Locale): Promise<TransfersView> {
  const keys = ["transfers.categories", "transfers.vehicles", "transfers.services", "transfers.types"];
  const settings = await db.companySetting.findMany({ where: { key: { in: keys } } });
  const rowsOf = (key: string) => {
    const v = settings.find((s) => s.key === key)?.value;
    return (Array.isArray(v) ? (v as unknown as TransferRow[]) : [])
      .filter((r) => r?.values?.status === "PUBLISHED")
      .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));
  };
  const [cats, vehicles, services, types] = keys.map(rowsOf) as [TransferRow[], TransferRow[], TransferRow[], TransferRow[]];
  const list = (r: TransferRow, f: "photos" | "videos") => {
    const v = r.values ?? {};
    const own = v[f] ?? (f === "photos" ? [v.image, v.image2, v.image3].filter(Boolean).join(",") : (v.video ?? ""));
    return own.split(",").filter(Boolean);
  };
  const ids = [...cats, ...vehicles, ...services, ...types].flatMap((r) => [...list(r, "photos"), ...list(r, "videos")]);
  const found = ids.length ? await db.mediaAsset.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, ...asset.select } }) : [];
  const map = new Map(found.map((a) => [a.id, a]));
  const pic = (id?: string) => (id ? image(map.get(id), locale) : null);
  const base = (r: TransferRow) => {
    const t = pickTranslation<{ name?: string; description?: string; features?: string }>(r.text, locale);
    if (!t?.name) return null;
    return { id: r.id, name: t.name, description: t.description ?? "", features: t.features ?? "", image: pic(list(r, "photos")[0]) };
  };
  const simple = (rows: TransferRow[]) =>
    rows.flatMap((r) => {
      const b = base(r);
      return b ? [{ id: b.id, name: b.name, description: b.description, image: b.image }] : [];
    });
  const media = (r: TransferRow) => ({
    photos: list(r, "photos").map(pic).filter((x): x is PublicImage => !!x),
    videos: list(r, "videos").map((x) => mediaUrl(map.get(x))).filter((x): x is string => !!x),
  });
  const categories = simple(cats);
  const typeList = simple(types).map((b) => ({ ...b, ...media(types.find((r) => r.id === b.id)!) }));
  const liveTypes = new Set(typeList.map((x) => x.id));
  const modeOf = (m?: string) => (m === "car" || m === "bus" || m === "air" ? m : null);
  const live = new Set(categories.map((c) => c.id));
  const num = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : null);
  return {
    categories,
    types: typeList,
    services: simple(services).map((b) => {
      const r = services.find((x) => x.id === b.id)!;
      const ty = r.values?.type;
      return { ...b, ...media(r), type: ty && liveTypes.has(ty) ? ty : null, mode: modeOf(r.values?.mode) };
    }),
    vehicles: vehicles.flatMap((r) => {
      const b = base(r);
      const v = r.values ?? {};
      if (!b || !live.has(v.category ?? "")) return [];
      const m = media(r);
      return [
        {
          id: b.id,
          name: b.name,
          description: b.description,
          image: b.image,
          category: v.category!,
          photos: m.photos,
          video: m.videos[0] ?? null,
          videos: m.videos,
          passengers: num(v.passengers),
          luggage: num(v.luggage),
          features: b.features.split("\n").map((s) => s.trim()).filter(Boolean),
        },
      ];
    }),
  };
}

export type TourGuide = { id: string; name: string; role: string; bio: string; languages: string; years: number | null; photo: PublicImage | null };
/** Guide profiles for the About Us page (setting `about.guides`, edited under Content → Tour guides). */
export async function readTourGuides(locale: Locale): Promise<TourGuide[]> {
  const row = await db.companySetting.findUnique({ where: { key: "about.guides" } });
  const rows = (Array.isArray(row?.value) ? (row.value as unknown as TransferRow[]) : [])
    .filter((r) => r?.values?.status === "PUBLISHED")
    .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));
  const ids = rows.map((r) => r.values?.photo).filter((x): x is string => !!x);
  const found = ids.length ? await db.mediaAsset.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, ...asset.select } }) : [];
  const map = new Map(found.map((a) => [a.id, a]));
  return rows.flatMap((r) => {
    const t = pickTranslation<{ name?: string; role?: string; description?: string }>(r.text, locale);
    if (!t?.name) return [];
    const v = r.values ?? {};
    return [
      {
        id: r.id,
        name: t.name,
        role: t.role ?? "",
        bio: t.description ?? "",
        languages: v.languages ?? "",
        years: v.years && /^\d+$/.test(v.years) ? Number(v.years) : null,
        photo: v.photo ? image(map.get(v.photo), locale) : null,
      },
    ];
  });
}

export type TransferRoute = { to: string; km: number; minutes: number; prices: (number | null)[] };
export type TransferDetails = { lead: string; routes: TransferRoute[]; fromPrice: number | null; minutes: number | null };
type TransferDetailRow = {
  rows?: { to?: Record<string, string>; km?: number; min?: number; p?: (number | null)[] }[];
  text?: Record<string, { lead?: string }>;
};

/** Premium transfer type extras (route prices per vehicle class, lead text), kept in the setting `transfers.details` by type id. */
export async function readTransferDetails(locale: Locale, id: string): Promise<TransferDetails | null> {
  const row = await db.companySetting.findUnique({ where: { key: "transfers.details" } });
  const d = ((row?.value ?? {}) as Record<string, TransferDetailRow>)[id];
  if (!d) return null;
  const routes = (d.rows ?? []).map((r) => ({
    to: r.to?.[locale] ?? r.to?.en ?? "",
    km: Number(r.km) || 0,
    minutes: Number(r.min) || 0,
    prices: (r.p ?? []).map((n) => (typeof n === "number" && n > 0 ? n : null)),
  }));
  const nums = routes.flatMap((r) => r.prices).filter((n): n is number => n !== null);
  const mins = routes.map((r) => r.minutes).filter((n) => n > 0);
  return {
    lead: d.text?.[locale]?.lead ?? d.text?.en?.lead ?? "",
    routes,
    fromPrice: nums.length ? Math.min(...nums) : null,
    minutes: mins.length ? Math.min(...mins) : null,
  };
}

export type CruiseCategory = "standard" | "deluxe" | "ultraDeluxe" | "luxury";
export type CruiseDetails = {
  tourType: "private" | "smallGroup" | null;
  /** Per person in USD, for the whole package: [triple, double, single] by season. */
  prices: Partial<Record<CruiseCategory, { summer: number[]; winter: number[] }>>;
  ships: string[];
  schedule: string;
  route: string;
  pickup: string;
  hotel: string;
  fromPrice: number | null;
};
type CruiseRow = {
  tourType?: "private" | "smallGroup";
  prices?: CruiseDetails["prices"];
  ships?: string[];
  text?: Record<string, { schedule?: string; route?: string; pickup?: string; hotel?: string }>;
};

/** Nile cruise extras (prices by cabin and season, ships, schedule), kept in the setting `cruises.details` by product code. */
export async function readCruiseDetails(locale: Locale, code: string): Promise<CruiseDetails | null> {
  const row = await db.companySetting.findUnique({ where: { key: "cruises.details" } });
  const all = (row?.value ?? {}) as Record<string, CruiseRow>;
  const c = all[code];
  if (!c) return null;
  const tx = c.text?.[locale] ?? c.text?.en ?? {};
  const prices = c.prices ?? {};
  const nums = Object.values(prices).flatMap((p) => [...(p?.summer ?? []), ...(p?.winter ?? [])]).filter((n) => n > 0);
  return {
    tourType: c.tourType ?? null,
    prices,
    ships: c.ships ?? [],
    schedule: tx.schedule ?? "",
    route: tx.route ?? "",
    pickup: tx.pickup ?? "",
    hotel: tx.hotel ?? "",
    fromPrice: nums.length ? Math.min(...nums) : null,
  };
}

/** English titles and addresses of published products and destinations, for /llms.txt. */
export async function readLlmsIndex() {
  const [products, destinations] = await Promise.all([
    db.productTranslation
      .findMany({
        where: { locale: "en", status: "PUBLISHED", product: { status: "PUBLISHED" } },
        select: { title: true, slug: true, summary: true, product: { select: { type: true } } },
        orderBy: { title: "asc" },
        take: 300,
      })
      .catch(() => []),
    db.destinationTranslation
      .findMany({
        where: { locale: "en", destination: { status: "PUBLISHED" } },
        select: { name: true, slug: true },
        orderBy: { name: "asc" },
      })
      .catch(() => []),
  ]);
  return { products, destinations };
}
