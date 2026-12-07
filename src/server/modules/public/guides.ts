import "server-only";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { parseSections, sectionHasContent } from "@/server/modules/cms/guides";
import { MEGA_MENU_KEY, parseMegaMenu } from "@/server/modules/cms/mega-menu";
import { cairoDate, cairoTime } from "@/server/modules/booking/time";
import { mediaUrl } from "@/server/modules/media/urls";
import { pickTranslation, readDestinations, readProductCards, type LocalizedSlugs, type PublicImage } from "./queries";

/** Read models for the Travel Guide, the Tours mega menu and the Tour Calendar (D-064). */

const assetSelect = { storageKey: true, bucket: true, translations: true, width: true, height: true, focalX: true, focalY: true } as const;
type AssetRow = { storageKey: string; bucket: string; translations: unknown; width: number | null; height: number | null; focalX: unknown; focalY: unknown };

function img(a: AssetRow | null | undefined, locale: Locale, alt?: string): PublicImage | null {
  const url = mediaUrl(a);
  if (!url || !a) return null;
  const fx = a.focalX == null ? null : Number(a.focalX);
  const fy = a.focalY == null ? null : Number(a.focalY);
  return {
    url,
    alt: alt || pickTranslation<{ alt?: string }>(a.translations, locale)?.alt || "",
    width: a.width,
    height: a.height,
    position: fx !== null && fy !== null ? `${Math.round(fx * 100)}% ${Math.round(fy * 100)}%` : null,
  };
}

const visibleGuide = (locale: Locale) => ({
  status: "PUBLISHED" as const,
  destination: { deletedAt: null },
  translations: { some: { locale, status: "PUBLISHED" as const } },
});

export type GuideCard = {
  id: string;
  slug: string;
  title: string;
  city: string;
  excerpt: string | null;
  image: PublicImage | null;
  isFeatured: boolean;
  destinationKey: string;
};

export async function readGuideCards(locale: Locale): Promise<GuideCard[]> {
  const rows = await db.travelGuide.findMany({
    where: visibleGuide(locale),
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { updatedAt: "desc" }],
    include: {
      translations: { where: { locale } },
      destination: { select: { key: true, heroAsset: { select: assetSelect }, translations: { where: { locale }, select: { name: true } } } },
      media: { where: { isCover: true }, take: 1, include: { asset: { select: assetSelect } } },
    },
  });
  return rows.map((g) => {
    const t = g.translations[0]!;
    const cover = g.media[0];
    const coverAlt = cover ? pickTranslation<{ alt?: string }>(cover.translations, locale)?.alt : undefined;
    return {
      id: g.id,
      slug: t.slug,
      title: t.title,
      city: g.destination.translations[0]?.name ?? t.title,
      excerpt: t.excerpt ?? t.intro,
      image: img(cover?.asset, locale, coverAlt) ?? img(g.destination.heroAsset, locale),
      isFeatured: g.isFeatured,
      destinationKey: g.destination.key,
    };
  });
}

/**
 * One guide in one language. With `preview` (dashboard only) drafts are returned too, so editors can
 * see unpublished content in the real layout.
 */
export async function readGuide(locale: Locale, by: { slug: string } | { id: string }, preview = false) {
  const t =
    "slug" in by
      ? await db.travelGuideTranslation.findUnique({ where: { locale_slug: { locale, slug: by.slug } } })
      : await db.travelGuideTranslation.findUnique({ where: { guideId_locale: { guideId: by.id, locale } } });
  if (!t || (!preview && t.status !== "PUBLISHED")) return null;
  const g = await db.travelGuide.findUnique({
    where: { id: t.guideId },
    include: {
      ogAsset: { select: assetSelect },
      destination: {
        select: {
          id: true,
          key: true,
          deletedAt: true,
          status: true,
          heroAsset: { select: assetSelect },
          translations: { where: { locale, status: "PUBLISHED" }, select: { name: true, slug: true } },
        },
      },
      translations: { where: { status: "PUBLISHED" }, select: { locale: true, slug: true } },
      media: { orderBy: { sortOrder: "asc" }, include: { asset: { select: { ...assetSelect, deletedAt: true } } } },
    },
  });
  if (!g || g.destination.deletedAt || (!preview && g.status !== "PUBLISHED")) return null;
  const gallery = g.media.flatMap((m) => {
    if (m.asset.deletedAt) return [];
    const text = pickTranslation<{ caption?: string; alt?: string }>(m.translations, locale);
    const image = img(m.asset, locale, text?.alt);
    return image ? [{ image, caption: text?.caption ?? "", isCover: m.isCover }] : [];
  });
  const hero = gallery.find((x) => x.isCover)?.image ?? gallery[0]?.image ?? img(g.destination.heroAsset, locale);
  const relatedIds = Array.isArray(g.relatedProductIds) ? (g.relatedProductIds as string[]) : [];
  const relatedDestIds = Array.isArray(g.relatedDestinationIds) ? (g.relatedDestinationIds as string[]) : [];
  const [cards, destinations, guides] = await Promise.all([readProductCards(locale), readDestinations(locale), readGuideCards(locale)]);
  const key = g.destination.key;
  // Chosen experiences first (in their order), then the destination's own published experiences.
  const chosen = relatedIds.map((id) => cards.find((c) => c.id === id)).filter((c) => !!c);
  const auto = cards.filter((c) => !relatedIds.includes(c.id) && (c.destination?.key === key || c.destinationKeys.includes(key)));
  const products = [...chosen, ...auto].slice(0, 9);
  const relatedDestinations = relatedDestIds
    .map((id) => destinations.find((d) => d.id === id))
    .filter((d) => !!d);
  return {
    id: g.id,
    status: t.status,
    guideStatus: g.status,
    title: t.title,
    slug: t.slug,
    city: g.destination.translations[0]?.name ?? t.title,
    destinationKey: g.destination.key,
    destinationSlug: g.destination.status === "PUBLISHED" ? (g.destination.translations[0]?.slug ?? null) : null,
    excerpt: t.excerpt,
    intro: t.intro,
    sections: parseSections(t.sections).filter((s) => s.visible && sectionHasContent(s)),
    hero,
    gallery,
    ogImage: img(g.ogAsset, locale) ?? hero,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    canonicalUrl: t.canonicalUrl,
    noindex: t.noindex,
    publishedAt: t.publishedAt?.toISOString() ?? null,
    updatedAt: t.updatedAt.toISOString(),
    tours: products.filter((p) => p.type === "TOUR"),
    excursions: products.filter((p) => p.type === "EXCURSION"),
    relatedDestinations,
    otherGuides: guides.filter((x) => x.id !== g.id).slice(0, 4),
    slugs: Object.fromEntries(g.translations.map((x) => [x.locale, x.slug])) as LocalizedSlugs,
  };
}
export type GuideDetail = NonNullable<Awaited<ReturnType<typeof readGuide>>>;

/** Published guide slug for a destination (for "Read the guide" links on destination pages). */
export async function readGuideSlugForDestination(locale: Locale, destinationKey: string) {
  const t = await db.travelGuideTranslation.findFirst({
    where: { locale, status: "PUBLISHED", guide: { status: "PUBLISHED", destination: { key: destinationKey } } },
    select: { slug: true },
  });
  return t?.slug ?? null;
}

// ───────────── Mega menu ─────────────

export type MegaMenuItem = {
  id: string;
  type: "TOUR" | "EXCURSION";
  slug: string;
  title: string;
  summary: string | null;
  fromPrice: string | null;
  currency: string;
  image: PublicImage | null;
};

/** The featured experiences chosen in Dashboard → Website → Mega menu, published ones only, in order. */
export async function readMegaMenu(locale: Locale): Promise<MegaMenuItem[]> {
  const row = await db.companySetting.findUnique({ where: { key: MEGA_MENU_KEY } });
  const config = parseMegaMenu(row?.value);
  if (config.items.length === 0) return [];
  const cards = await readProductCards(locale);
  const overrides = config.items.map((i) => i.assetId).filter((x): x is string => !!x);
  const assets = overrides.length
    ? await db.mediaAsset.findMany({ where: { id: { in: overrides }, deletedAt: null }, select: { id: true, ...assetSelect } })
    : [];
  return config.items
    .flatMap((it) => {
      const c = cards.find((x) => x.id === it.productId);
      if (!c) return [];
      const override = it.assetId ? img(assets.find((a) => a.id === it.assetId), locale, c.title) : null;
      return [{ id: c.id, type: c.type, slug: c.slug, title: c.title, summary: c.summary, fromPrice: c.fromPrice, currency: c.currency, image: override ?? c.image }];
    })
    .slice(0, config.limit);
}

// ───────────── Tour calendar ─────────────

export type CalendarDeparture = { productId: string; date: string; time: string; seatsLeft: number };

/**
 * Open departures in one Cairo month across all published experiences. Only real departures from the
 * availability system are listed; closed, full, past or blacked-out dates are left out.
 */
export async function readTourCalendar(locale: Locale, month: string, now = new Date()) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const from = `${month}-01`;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const to = `${month}-${String(last).padStart(2, "0")}`;
  const cards = (await readProductCards(locale)).filter((c) => c.type === "TOUR" || c.type === "EXCURSION");
  const ids = cards.map((c) => c.id);
  if (ids.length === 0) return { departures: [] as CalendarDeparture[], products: cards };
  const [rows, blackouts, products] = await Promise.all([
    db.departure.findMany({
      where: {
        productId: { in: ids },
        status: "OPEN",
        startsAt: { gt: now, gte: new Date(Date.UTC(y, m - 1, 0)), lt: new Date(Date.UTC(y, m, 2)) },
      },
      orderBy: { startsAt: "asc" },
      select: { productId: true, startsAt: true, capacity: true, seatsReserved: true, seatsHeld: true },
      take: 3000,
    }),
    db.blackoutDate.findMany({
      where: { date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) } },
      select: { productId: true, date: true },
    }),
    db.product.findMany({ where: { id: { in: ids } }, select: { id: true, cutoffHours: true } }),
  ]);
  const cutoff = new Map(products.map((p) => [p.id, p.cutoffHours]));
  const blocked = new Set(blackouts.map((b) => `${b.productId ?? "*"}|${b.date.toISOString().slice(0, 10)}`));
  const departures = rows.flatMap((d) => {
    const date = cairoDate(d.startsAt);
    if (date < from || date > to) return [];
    if (blocked.has(`*|${date}`) || blocked.has(`${d.productId}|${date}`)) return [];
    if (d.startsAt.getTime() - now.getTime() < (cutoff.get(d.productId) ?? 0) * 3_600_000) return [];
    const seatsLeft = d.capacity - d.seatsReserved - d.seatsHeld;
    if (seatsLeft <= 0) return [];
    return [{ productId: d.productId, date, time: cairoTime(d.startsAt), seatsLeft }];
  });
  const used = new Set(departures.map((d) => d.productId));
  return { departures, products: cards.filter((c) => used.has(c.id)) };
}

// ───────────── Sitemap ─────────────

export async function readGuideSitemap() {
  const rows = await db.travelGuideTranslation.findMany({
    where: { status: "PUBLISHED", noindex: false, guide: { status: "PUBLISHED", destination: { deletedAt: null } } },
    select: { guideId: true, locale: true, slug: true, updatedAt: true },
  });
  return rows.map((r) => ({ group: r.guideId, locale: r.locale as Locale, slug: r.slug, updatedAt: r.updatedAt }));
}
