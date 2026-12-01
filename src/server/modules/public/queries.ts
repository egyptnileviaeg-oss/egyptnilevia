import "server-only";
import { db } from "@/server/db";
import type { Locale } from "@/i18n/config";
import { locales } from "@/i18n/config";
import { mediaUrl, type MediaRef } from "@/server/modules/media/urls";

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
const asset = { select: { storageKey: true, bucket: true, translations: true, width: true, height: true } };

function image(ref: (MediaRef & { translations: unknown }) | null | undefined, locale: Locale) {
  const url = mediaUrl(ref);
  if (!url || !ref) return null;
  const alt = pickTranslation<{ alt?: string }>(ref.translations, locale)?.alt ?? "";
  return { url, alt, width: ref.width ?? null, height: ref.height ?? null };
}
export type PublicImage = NonNullable<ReturnType<typeof image>>;

// ───────────── Navigation and company ─────────────

export type NavLink = { href: string; label: string };

export async function readMenus(locale: Locale): Promise<Record<string, NavLink[]>> {
  const menus = await db.navigationMenu.findMany({
    include: { items: { where: { visible: true, parentId: null }, orderBy: { sortOrder: "asc" } } },
  });
  const result: Record<string, NavLink[]> = {};
  for (const menu of menus) {
    result[menu.key] = menu.items.flatMap((item) => {
      const label = pickTranslation<{ label?: string }>(item.translations, locale)?.label;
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
  social: { platform: string; url: string }[];
};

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
};

const destinationVisible = (locale: Locale) => ({
  ...published,
  translations: { some: { locale, status: "PUBLISHED" as const } },
});

export async function readDestinations(locale: Locale): Promise<DestinationCard[]> {
  const rows = await db.destination.findMany({
    where: destinationVisible(locale),
    orderBy: { sortOrder: "asc" },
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
      image: image(d.heroAsset, locale),
      productCount: ids.size,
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
  const products = (await readProductCards(locale)).filter(
    (p) => p.destination?.key === d.key || p.destinationKeys.includes(d.key),
  );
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
    image: image(d.heroAsset, locale),
    highlights,
    tours: products.filter((p) => p.type === "TOUR"),
    excursions: products.filter((p) => p.type === "EXCURSION"),
    slugs: Object.fromEntries(d.translations.map((x) => [x.locale, x.slug])) as LocalizedSlugs,
  };
}

export type CategoryOption = { key: string; name: string; slug: string; appliesTo: string[] };

export async function readCategories(locale: Locale): Promise<CategoryOption[]> {
  const rows = await db.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { translations: { where: { locale, status: "PUBLISHED" } } },
  });
  return rows.flatMap((c) =>
    c.translations[0]
      ? [
          {
            key: c.key,
            name: c.translations[0].name,
            slug: c.translations[0].slug,
            appliesTo: Array.isArray(c.appliesTo) ? (c.appliesTo as string[]) : [],
          },
        ]
      : [],
  );
}

// ───────────── Products ─────────────

function productVisible(locale: Locale) {
  return { ...published, translations: { some: { locale, status: "PUBLISHED" as const } } };
}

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
export function fromPrice(
  tiers: { amount: { toString(): string }; paxType: string | null; validFrom: Date | null; validTo: Date | null }[],
  today = new Date(),
): string | null {
  const day = today.toISOString().slice(0, 10);
  const current = tiers.filter(
    (t) =>
      (t.paxType === null || t.paxType === "ADULT") &&
      (!t.validFrom || t.validFrom.toISOString().slice(0, 10) <= day) &&
      (!t.validTo || t.validTo.toISOString().slice(0, 10) >= day),
  );
  if (current.length === 0) return null;
  return current.map((t) => t.amount.toString()).sort((a, b) => Number(a) - Number(b))[0];
}

export async function readProductCards(locale: Locale): Promise<ProductCard[]> {
  const rows = await db.product.findMany({
    where: productVisible(locale),
    include: {
      translations: { where: { locale } },
      primaryDestination: { include: { translations: { where: { locale, status: "PUBLISHED" } } } },
      destinations: { include: { destination: { select: { key: true } } } },
      categories: { include: { category: { select: { key: true } } } },
      priceTiers: true,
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
      image: image(p.coverAsset, locale),
      isFeatured: p.isFeatured,
      featuredOrder: p.featuredOrder,
      publishedAt: p.publishedAt?.toISOString() ?? null,
    };
  });
}

export type CatalogueFilters = {
  type: "TOUR" | "EXCURSION";
  q?: string;
  destination?: string;
  category?: string;
  duration?: "half-day" | "full-day" | "multi-day";
  minPrice?: number;
  maxPrice?: number;
  sort?: "recommended" | "price-asc" | "price-desc" | "newest";
  page?: number;
};
export const PAGE_SIZE = 12;

function durationBucket(p: ProductCard): CatalogueFilters["duration"] | null {
  if (p.durationDays && p.durationDays > 1) return "multi-day";
  if (p.durationMinutes != null) return p.durationMinutes <= 300 ? "half-day" : "full-day";
  if (p.durationDays === 1) return "full-day";
  return null;
}

/** Filtering, sorting and paging over the cached card list (the catalogue is hundreds of items, not millions). */
export function applyCatalogueFilters(cards: ProductCard[], f: CatalogueFilters) {
  const q = f.q?.trim().toLocaleLowerCase();
  let list = cards.filter(
    (p) =>
      p.type === f.type &&
      (!f.destination || p.destinationKeys.includes(f.destination)) &&
      (!f.category || p.categoryKeys.includes(f.category)) &&
      (!f.duration || durationBucket(p) === f.duration) &&
      (f.minPrice == null || (p.fromPrice != null && Number(p.fromPrice) >= f.minPrice)) &&
      (f.maxPrice == null || (p.fromPrice != null && Number(p.fromPrice) <= f.maxPrice)) &&
      (!q || `${p.title} ${p.summary ?? ""}`.toLocaleLowerCase().includes(q)),
  );
  const price = (p: ProductCard) => (p.fromPrice == null ? Number.POSITIVE_INFINITY : Number(p.fromPrice));
  switch (f.sort) {
    case "price-asc":
      list = list.sort((a, b) => price(a) - price(b));
      break;
    case "price-desc":
      list = list.sort((a, b) => (b.fromPrice == null ? -1 : 0) || price(b) - price(a));
      break;
    case "newest":
      list = list.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
      break;
    default:
      list = list.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999) ||
          a.title.localeCompare(b.title),
      );
  }
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  return { items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total, page, pages };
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
          gallery: { orderBy: { sortOrder: "asc" }, include: { asset: asset } },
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
  const related = (await readProductCards(locale))
    .filter((c) => c.id !== p.id && c.type === p.type && c.destinationKeys.includes(p.primaryDestination.key))
    .slice(0, 3);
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
    images: [image(p.coverAsset, locale), ...p.gallery.map((g) => image(g.asset, locale))].filter(
      (x): x is PublicImage => !!x,
    ),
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
  // Legal texts stay hidden until a legal review is recorded (FEATURES.md §1).
  const visible = page.translations.filter((t) => page.template !== "LEGAL" || t.legalReviewedAt);
  const t = visible.find((x) => x.locale === locale);
  if (!t) return null;
  return {
    key: page.key,
    template: page.template,
    title: t.title,
    body: t.body,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    linkedArticleCategoryId: page.linkedArticleCategoryId,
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

const articleVisible = (locale: Locale) => ({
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
  const related = (await readArticleCards(locale)).filter((c) => c.id !== a.id && c.categoryKey === a.category.key).slice(0, 3);
  return {
    id: a.id,
    title: t.title,
    slug: t.slug,
    excerpt: t.excerpt,
    body: t.body,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    author: a.author?.name ?? null,
    category: category ? { key: a.category.key, name: category } : null,
    tags: a.tags.flatMap((x) => {
      const tt = pickTranslation<{ name?: string }>(x.tag.translations, locale);
      return tt?.name ? [tt.name] : [];
    }),
    readingMinutes: a.readingMinutes,
    publishedAt: a.publishedAt?.toISOString() ?? null,
    related,
    slugs: Object.fromEntries(a.translations.map((x) => [x.locale, x.slug])) as LocalizedSlugs,
  };
}

// ───────────── Payment methods (How to pay) ─────────────

export async function readEnabledPaymentMethods(locale: Locale) {
  const rows = await db.paymentMethod.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } });
  return rows.flatMap((m) => {
    const t = pickTranslation<{ label?: string; instructions?: string }>(m.translations, locale);
    return t?.label ? [{ code: m.code, label: t.label, instructions: t.instructions ?? "" }] : [];
  });
}

// ───────────── Sitemap ─────────────

export async function readSitemapEntries() {
  const [destinations, products, articles, pages] = await Promise.all([
    db.destinationTranslation.findMany({
      where: { status: "PUBLISHED", destination: published },
      select: { locale: true, slug: true, destinationId: true, updatedAt: true },
    }),
    db.productTranslation.findMany({
      where: { status: "PUBLISHED", product: published },
      select: { locale: true, slug: true, productId: true, updatedAt: true, product: { select: { type: true } } },
    }),
    db.articleTranslation.findMany({
      where: { status: "PUBLISHED", article: published },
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
  ]);
  return {
    destinations: destinations.map((d) => ({ group: d.destinationId, locale: d.locale as Locale, slug: d.slug, updatedAt: d.updatedAt })),
    products: products.map((p) => ({
      group: p.productId,
      locale: p.locale as Locale,
      slug: p.slug,
      type: p.product.type,
      updatedAt: p.updatedAt,
    })),
    articles: articles.map((a) => ({ group: a.articleId, locale: a.locale as Locale, slug: a.slug, updatedAt: a.article.updatedAt })),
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
