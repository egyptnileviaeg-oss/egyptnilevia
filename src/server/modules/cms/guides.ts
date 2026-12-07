import "server-only";
import { z } from "zod";
import { locales, type Locale } from "@/i18n/config";
import { isSlug, slugify } from "@/lib/slug";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { mediaUrl } from "@/server/modules/media/urls";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Travel Guides CMS (D-064). A guide adds editorial content to one existing destination: it never
 * creates a city. Each language is its own translation with its own sections, SEO and publish state;
 * the guide is public only while the guide and that language are both published.
 */

export const GUIDE_SECTION_TYPES = {
  about: { label: "About the city", items: false },
  history: { label: "History and culture", items: false },
  attractions: { label: "Top attractions", items: true },
  things_to_do: { label: "Things to do", items: true },
  experiences: { label: "Local experiences", items: true },
  best_time: { label: "Best time to visit", items: false },
  weather: { label: "Weather and seasons", items: false },
  food: { label: "Food and dining", items: true },
  shopping: { label: "Shopping and markets", items: true },
  transport: { label: "Transportation", items: false },
  tips: { label: "Travel tips", items: true },
  stay: { label: "Suggested stay", items: false },
  faq: { label: "FAQs", items: true },
  gallery: { label: "Image gallery", items: false },
  video: { label: "Video", items: false },
  custom: { label: "Custom text", items: false },
} as const;
export type GuideSectionType = keyof typeof GUIDE_SECTION_TYPES;
const SECTION_KEYS = Object.keys(GUIDE_SECTION_TYPES) as [GuideSectionType, ...GuideSectionType[]];

const itemSchema = z.object({
  title: z.string().trim().max(200).default(""),
  text: z.string().trim().max(3000).default(""),
  assetId: z.string().max(32).default(""),
});
export const sectionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  type: z.enum(SECTION_KEYS),
  heading: z.string().trim().max(200).default(""),
  body: z.string().trim().max(20000).default(""),
  items: z.array(itemSchema).max(40).default([]),
  videoUrl: z.string().trim().max(500).default(""),
  visible: z.boolean().default(true),
});
export type GuideSection = z.infer<typeof sectionSchema>;

/** Sections a new guide starts with; empty ones never render on the website. */
const STARTER: GuideSectionType[] = ["about", "history", "attractions", "things_to_do", "best_time", "food", "shopping", "transport", "tips", "stay"];

export function parseSections(raw: unknown): GuideSection[] {
  const r = z.array(sectionSchema).safeParse(raw);
  return r.success ? r.data : [];
}

// ───────────── Listing and options ─────────────

export type GuideFilter = { q?: string; status?: string; featured?: boolean; lang?: string };

export async function listGuides(actor: StaffActor, f: GuideFilter = {}) {
  authorize(actor, "content:view");
  const rows = await db.travelGuide.findMany({
    where: {
      ...(f.status === "ARCHIVED" ? { status: "ARCHIVED" } : f.status ? { status: f.status as "PUBLISHED" } : { status: { not: "ARCHIVED" } }),
      ...(f.featured ? { isFeatured: true } : {}),
      ...(f.lang ? { translations: { some: { locale: f.lang } } } : {}),
      ...(f.q
        ? { destination: { translations: { some: { name: { contains: f.q } } } } }
        : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: {
      destination: { select: { key: true, heroAsset: { select: { storageKey: true, bucket: true } }, translations: { where: { locale: "en" }, select: { name: true } } } },
      translations: { select: { locale: true, slug: true, status: true, title: true } },
      media: { where: { isCover: true }, take: 1, include: { asset: { select: { storageKey: true, bucket: true } } } },
    },
  });
  const counts = await db.travelGuide.groupBy({ by: ["status"], _count: true });
  return {
    rows: rows.map((g) => ({
      id: g.id,
      city: g.destination.translations[0]?.name ?? g.destination.key,
      enSlug: g.translations.find((t) => t.locale === "en")?.slug ?? g.translations[0]?.slug ?? "",
      languages: g.translations.map((t) => ({ locale: t.locale, published: t.status === "PUBLISHED" })),
      status: g.status,
      isFeatured: g.isFeatured,
      updatedAt: g.updatedAt.toISOString(),
      thumb: mediaUrl(g.media[0]?.asset ?? g.destination.heroAsset),
    })),
    counts: {
      total: counts.filter((c) => c.status !== "ARCHIVED").reduce((n, c) => n + c._count, 0),
      published: counts.find((c) => c.status === "PUBLISHED")?._count ?? 0,
      drafts: counts.filter((c) => c.status === "DRAFT" || c.status === "UNPUBLISHED").reduce((n, c) => n + c._count, 0),
      archived: counts.find((c) => c.status === "ARCHIVED")?._count ?? 0,
    },
  };
}

/** Destinations, tours and excursions an editor can link to a guide. */
export async function guideOptions(actor: StaffActor) {
  authorize(actor, "content:view");
  const [destinations, products] = await Promise.all([
    db.destination.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: { id: true, key: true, status: true, travelGuide: { select: { id: true } }, translations: { where: { locale: "en" }, select: { name: true } } },
    }),
    db.product.findMany({
      where: { deletedAt: null },
      orderBy: [{ type: "asc" }, { code: "asc" }],
      select: { id: true, code: true, type: true, status: true, translations: { where: { locale: "en" }, select: { title: true } } },
    }),
  ]);
  return {
    destinations: destinations.map((d) => ({
      id: d.id,
      name: d.translations[0]?.name ?? d.key,
      published: d.status === "PUBLISHED",
      guideId: d.travelGuide?.id ?? null,
    })),
    products: products.map((p) => ({
      id: p.id,
      label: `${p.translations[0]?.title ?? p.code} (${p.type === "TOUR" ? "tour" : "excursion"})`,
      type: p.type,
      published: p.status === "PUBLISHED",
    })),
  };
}

// ───────────── Create ─────────────

const createSchema = z.object({
  destinationId: z.string().min(1, "Choose a destination").max(32),
  locale: z.enum(locales).default("en"),
  featured: z.boolean().default(false),
});

export async function createGuide(actor: StaffActor, raw: unknown) {
  authorize(actor, "content:edit");
  const input = createSchema.parse(raw);
  const d = await db.destination.findFirst({
    where: { id: input.destinationId, deletedAt: null },
    include: { translations: true, travelGuide: { select: { id: true } } },
  });
  if (!d) throw new EditError("This destination no longer exists.");
  if (d.travelGuide) throw new EditError("This destination already has a guide. Open it from the list.");
  const dt = d.translations.find((t) => t.locale === input.locale) ?? d.translations.find((t) => t.locale === "en");
  const name = dt?.name ?? d.key;
  const slug = await freeSlug(input.locale, dt?.slug ?? slugify(name));
  const guide = await db.$transaction(async (tx) => {
    const g = await tx.travelGuide.create({
      data: {
        destinationId: d.id,
        isFeatured: input.featured,
        relatedProductIds: [],
        relatedDestinationIds: [],
        createdById: actor.userId,
        updatedById: actor.userId,
        translations: {
          create: {
            locale: input.locale,
            title: name,
            slug,
            excerpt: dt?.intro ?? null,
            sections: STARTER.map((type, i) => ({ id: `s${i + 1}`, type, heading: "", body: "", items: [], videoUrl: "", visible: true })),
          },
        },
      },
    });
    // The destination's own photo starts the gallery, so a new guide has a hero at once.
    if (d.heroAssetId)
      await tx.travelGuideMedia.create({ data: { guideId: g.id, assetId: d.heroAssetId, isCover: true, translations: {} } });
    await audit({ actorId: actor.userId, action: "guide.create", entityType: "TravelGuide", entityId: g.id, after: { destination: d.key }, ipAddress: actor.ipAddress }, tx);
    return g;
  });
  return guide.id;
}

async function freeSlug(locale: string, base: string, exceptGuide?: string) {
  const root = isSlug(base) ? base : slugify(base) || "guide";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? root : `${root}-${n}`;
    const clash = await db.travelGuideTranslation.findFirst({
      where: { locale, slug, ...(exceptGuide ? { guideId: { not: exceptGuide } } : {}) },
      select: { id: true },
    });
    if (!clash) return slug;
  }
  throw new EditError("Choose another address.");
}

// ───────────── Read for editing ─────────────

export async function getGuideForEdit(actor: StaffActor, id: string) {
  authorize(actor, "content:view");
  const g = await db.travelGuide.findUnique({
    where: { id },
    include: {
      destination: { select: { id: true, key: true, translations: { select: { locale: true, name: true } } } },
      translations: true,
      media: { orderBy: { sortOrder: "asc" }, include: { asset: { select: { id: true, storageKey: true, bucket: true, originalFilename: true, translations: true } } } },
    },
  });
  if (!g) return null;
  return {
    id: g.id,
    status: g.status,
    isFeatured: g.isFeatured,
    sortOrder: g.sortOrder,
    ogAssetId: g.ogAssetId,
    relatedProductIds: asIds(g.relatedProductIds),
    relatedDestinationIds: asIds(g.relatedDestinationIds),
    updatedAt: g.updatedAt.toISOString(),
    destination: {
      id: g.destination.id,
      key: g.destination.key,
      names: Object.fromEntries(g.destination.translations.map((t) => [t.locale, t.name])) as Partial<Record<Locale, string>>,
    },
    texts: Object.fromEntries(
      g.translations.map((t) => [
        t.locale,
        {
          title: t.title,
          slug: t.slug,
          excerpt: t.excerpt ?? "",
          intro: t.intro ?? "",
          sections: parseSections(t.sections),
          seoTitle: t.seoTitle ?? "",
          seoDescription: t.seoDescription ?? "",
          canonicalUrl: t.canonicalUrl ?? "",
          noindex: t.noindex,
          status: t.status,
          publishedAt: t.publishedAt?.toISOString() ?? null,
          updatedAt: t.updatedAt.toISOString(),
        },
      ]),
    ) as Partial<Record<Locale, GuideText>>,
    media: g.media.map((m) => ({
      assetId: m.assetId,
      url: mediaUrl(m.asset)!,
      filename: m.asset.originalFilename,
      isCover: m.isCover,
      text: (m.translations ?? {}) as Partial<Record<Locale, { caption?: string; alt?: string }>>,
    })),
  };
}
export type GuideForEdit = NonNullable<Awaited<ReturnType<typeof getGuideForEdit>>>;
export type GuideText = {
  title: string;
  slug: string;
  excerpt: string;
  intro: string;
  sections: GuideSection[];
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  noindex: boolean;
  status: string;
  publishedAt: string | null;
  updatedAt: string;
};

const asIds = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

// ───────────── Save a language ─────────────

const textSchema = z.object({
  title: z.string().trim().min(2, "Enter the guide title").max(200),
  slug: z.string().trim().max(200).default(""),
  excerpt: z.string().trim().max(600).default(""),
  intro: z.string().trim().max(5000).default(""),
  sections: z.array(sectionSchema).max(40).default([]),
  seoTitle: z.string().trim().max(160).default(""),
  seoDescription: z.string().trim().max(320).default(""),
  canonicalUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https:\/\/[^\s]+$/.test(v), "The canonical address must start with https://")
    .default(""),
  noindex: z.boolean().default(false),
});

/** Saves one language. A changed address of a published language keeps the old address working (301). */
export async function saveGuideText(actor: StaffActor, id: string, locale: string, raw: unknown) {
  authorize(actor, "content:edit");
  if (!(locales as readonly string[]).includes(locale)) throw new EditError("Unknown language.");
  const input = textSchema.parse(raw);
  const g = await db.travelGuide.findUnique({ where: { id }, include: { translations: { where: { locale } } } });
  if (!g) throw new EditError("This guide no longer exists.");
  const before = g.translations[0];
  const wanted = slugify(input.slug || input.title);
  if (!isSlug(wanted)) throw new EditError("The address can use letters, numbers and dashes only.");
  const clash = await db.travelGuideTranslation.findFirst({ where: { locale, slug: wanted, guideId: { not: id } }, select: { id: true } });
  if (clash) throw new EditError("Another guide in this language already uses this address.");
  const ids = new Set<string>();
  for (const s of input.sections) {
    if (ids.has(s.id)) throw new EditError("Two sections share the same id. Reload the page and try again.");
    ids.add(s.id);
  }
  const data = {
    title: input.title,
    slug: wanted,
    excerpt: input.excerpt || null,
    intro: input.intro || null,
    sections: input.sections,
    seoTitle: input.seoTitle || null,
    seoDescription: input.seoDescription || null,
    canonicalUrl: input.canonicalUrl || null,
    noindex: input.noindex,
  };
  await db.$transaction(async (tx) => {
    await tx.travelGuideTranslation.upsert({
      where: { guideId_locale: { guideId: id, locale } },
      create: { guideId: id, locale, ...data },
      update: data,
    });
    if (before && before.slug !== wanted && before.status === "PUBLISHED") {
      const fromPath = `/${locale}/travel-guide/${before.slug}`;
      const toPath = `/${locale}/travel-guide/${wanted}`;
      await tx.redirect.upsert({ where: { fromPath }, create: { fromPath, toPath, statusCode: 301 }, update: { toPath, active: true } });
      // Older redirects to the previous address now point at the new one (no chains).
      await tx.redirect.updateMany({ where: { toPath: fromPath }, data: { toPath } });
      await tx.redirect.deleteMany({ where: { fromPath: toPath } });
    }
    await tx.travelGuide.update({ where: { id }, data: { updatedById: actor.userId } });
    await audit({ actorId: actor.userId, action: "guide.text", entityType: "TravelGuide", entityId: id, after: { locale, slug: wanted }, ipAddress: actor.ipAddress }, tx);
  });
}

/** Publishes or unpublishes one language. Publishing English never publishes another language. */
export async function setGuideLanguageStatus(actor: StaffActor, id: string, locale: string, publish: boolean) {
  authorize(actor, "content:publish");
  const t = await db.travelGuideTranslation.findUnique({ where: { guideId_locale: { guideId: id, locale } } });
  if (!t) throw new EditError("Save this language first.");
  if (publish) {
    const sections = parseSections(t.sections).filter((s) => s.visible && sectionHasContent(s));
    if (!t.intro && !t.excerpt && sections.length === 0)
      throw new EditError("Add an introduction or at least one section with content before publishing.");
  }
  await db.$transaction(async (tx) => {
    await tx.travelGuideTranslation.update({
      where: { id: t.id },
      data: publish ? { status: "PUBLISHED", publishedAt: t.publishedAt ?? new Date() } : { status: "DRAFT" },
    });
    // Publishing a language of a draft guide publishes the guide record too, so one click goes live.
    if (publish) {
      const g = await tx.travelGuide.findUnique({ where: { id }, select: { status: true } });
      if (g && g.status !== "PUBLISHED" && g.status !== "ARCHIVED") await tx.travelGuide.update({ where: { id }, data: { status: "PUBLISHED" } });
    }
    await audit({ actorId: actor.userId, action: publish ? "guide.publish" : "guide.unpublish", entityType: "TravelGuide", entityId: id, after: { locale }, ipAddress: actor.ipAddress }, tx);
  });
}

export function sectionHasContent(s: GuideSection) {
  if (s.type === "gallery") return true;
  if (s.type === "video") return !!s.videoUrl;
  return !!s.body || s.items.some((i) => i.title || i.text);
}

/** Whole-guide state: PUBLISHED, UNPUBLISHED (hidden in every language) or ARCHIVED. */
export async function setGuideStatus(actor: StaffActor, id: string, status: "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED" | "DRAFT") {
  authorize(actor, "content:publish");
  const g = await db.travelGuide.findUnique({ where: { id }, select: { status: true } });
  if (!g) throw new EditError("This guide no longer exists.");
  await db.travelGuide.update({ where: { id }, data: { status, updatedById: actor.userId } });
  await audit({ actorId: actor.userId, action: `guide.${status.toLowerCase()}`, entityType: "TravelGuide", entityId: id, before: { status: g.status }, after: { status }, ipAddress: actor.ipAddress });
}

/** Deletes a guide (not its destination, tours or photos). Only an archived guide can be deleted. */
export async function deleteGuide(actor: StaffActor, id: string) {
  authorize(actor, "content:publish");
  const g = await db.travelGuide.findUnique({ where: { id }, select: { status: true } });
  if (!g) throw new EditError("This guide no longer exists.");
  if (g.status !== "ARCHIVED") throw new EditError("Archive the guide before deleting it.");
  await db.travelGuide.delete({ where: { id } });
  await audit({ actorId: actor.userId, action: "guide.delete", entityType: "TravelGuide", entityId: id, ipAddress: actor.ipAddress });
}

// ───────────── Settings, relations and gallery ─────────────

const settingsSchema = z.object({
  isFeatured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  ogAssetId: z.string().max(32).default(""),
  relatedProductIds: z.array(z.string().max(32)).max(24).default([]),
  relatedDestinationIds: z.array(z.string().max(32)).max(12).default([]),
});

export async function saveGuideSettings(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "content:edit");
  const input = settingsSchema.parse(raw);
  const g = await db.travelGuide.findUnique({ where: { id }, select: { destinationId: true } });
  if (!g) throw new EditError("This guide no longer exists.");
  const [products, dests] = await Promise.all([
    db.product.findMany({ where: { id: { in: input.relatedProductIds }, deletedAt: null }, select: { id: true } }),
    db.destination.findMany({ where: { id: { in: input.relatedDestinationIds }, deletedAt: null }, select: { id: true } }),
  ]);
  const keep = (ids: string[], found: { id: string }[]) => [...new Set(ids)].filter((x) => found.some((f) => f.id === x));
  if (input.ogAssetId && !(await db.mediaAsset.count({ where: { id: input.ogAssetId, kind: "IMAGE", deletedAt: null } })))
    throw new EditError("The chosen sharing image no longer exists.");
  await db.travelGuide.update({
    where: { id },
    data: {
      isFeatured: input.isFeatured,
      sortOrder: input.sortOrder,
      ogAssetId: input.ogAssetId || null,
      relatedProductIds: keep(input.relatedProductIds, products),
      relatedDestinationIds: keep(input.relatedDestinationIds, dests).filter((x) => x !== g.destinationId),
      updatedById: actor.userId,
    },
  });
  await audit({ actorId: actor.userId, action: "guide.settings", entityType: "TravelGuide", entityId: id, ipAddress: actor.ipAddress });
}

const galleryItem = z.object({
  assetId: z.string().min(1).max(32),
  isCover: z.boolean().default(false),
  text: z.partialRecord(z.enum(locales), z.object({ caption: z.string().trim().max(300).default(""), alt: z.string().trim().max(300).default("") })).default({}),
});

/** Replaces the gallery (order = array order). Removing a photo here never deletes the media file. */
export async function saveGuideGallery(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "content:edit");
  const items = z.array(galleryItem).max(60).parse(raw);
  const ids = [...new Set(items.map((i) => i.assetId))];
  if (ids.length !== items.length) throw new EditError("A photo is in the gallery twice.");
  const found = await db.mediaAsset.count({ where: { id: { in: ids }, kind: "IMAGE", deletedAt: null } });
  if (found !== ids.length) throw new EditError("A chosen photo no longer exists. Reload the page.");
  const cover = items.findIndex((i) => i.isCover);
  await db.$transaction(async (tx) => {
    await tx.travelGuideMedia.deleteMany({ where: { guideId: id } });
    if (items.length)
      await tx.travelGuideMedia.createMany({
        data: items.map((it, n) => ({
          guideId: id,
          assetId: it.assetId,
          sortOrder: n,
          isCover: cover === -1 ? n === 0 : n === cover,
          translations: it.text,
        })),
      });
    await tx.travelGuide.update({ where: { id }, data: { updatedById: actor.userId } });
    await audit({ actorId: actor.userId, action: "guide.gallery", entityType: "TravelGuide", entityId: id, after: { photos: items.length }, ipAddress: actor.ipAddress }, tx);
  });
}
