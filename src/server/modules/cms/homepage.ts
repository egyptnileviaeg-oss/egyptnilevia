import "server-only";
import { z } from "zod";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { setMediaUsage } from "@/server/modules/media/usage";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { mediaUrl } from "@/server/modules/media/urls";
import { checkHref } from "./collections";

/**
 * Homepage builder (Phase 7): order, show or hide, texts in every language and the settings of each
 * section. The homepage is always live, so changes need `content:publish`.
 */
type CopyField = { name: string; label: string; long?: boolean; required?: boolean; href?: boolean };
const t = (name: string, label: string, extra: Partial<CopyField> = {}): CopyField => ({
  name,
  label,
  ...extra,
});
const TITLE = t("title", "Heading", { required: true });

export const SECTION_TYPES: Record<string, { label: string; copy: CopyField[] }> = {
  hero: {
    label: "Hero (top of the page)",
    copy: [
      t("eyebrow", "Small line above the heading"),
      TITLE,
      t("body", "Text", { long: true }),
      t("primaryLabel", "First button"),
      t("primaryHref", "First button links to", { href: true }),
      t("secondaryLabel", "Second button"),
      t("secondaryHref", "Second button links to", { href: true }),
    ],
  },
  intro: {
    label: "Brand introduction",
    copy: [t("eyebrow", "Small line above the heading"), TITLE, t("body", "Text", { long: true })],
  },
  featured_tours: {
    label: "Featured tours",
    copy: [TITLE, t("intro", "Introduction", { long: true }), t("linkLabel", "Link text")],
  },
  featured_excursions: {
    label: "Featured excursions",
    copy: [TITLE, t("intro", "Introduction", { long: true }), t("linkLabel", "Link text")],
  },
  destinations: {
    label: "Destinations",
    copy: [TITLE, t("intro", "Introduction", { long: true }), t("linkLabel", "Link text")],
  },
  experiences: {
    label: "Find your kind of trip (categories)",
    copy: [TITLE, t("intro", "Introduction", { long: true })],
  },
  why_us: {
    label: "Why travel with us",
    copy: [
      TITLE,
      ...[1, 2, 3, 4].flatMap((n) => [
        t(`item${n}Title`, `Point ${n} title`),
        t(`item${n}Body`, `Point ${n} text`, { long: true }),
      ]),
    ],
  },
  reviews: { label: "Guest reviews", copy: [TITLE, t("intro", "Introduction", { long: true })] },
  testimonials: { label: "Testimonials", copy: [TITLE, t("intro", "Introduction", { long: true })] },
  reels: { label: "Reels & videos", copy: [TITLE, t("intro", "Introduction", { long: true })] },
  tailor_made_cta: {
    label: "Tailor-made call to action",
    copy: [TITLE, t("body", "Text", { long: true }), t("buttonLabel", "Button")],
  },
  travel_guide: {
    label: "Travel Guide banner (city guides)",
    copy: [t("eyebrow", "Small line above the heading"), TITLE, t("body", "Text", { long: true }), t("linkLabel", "Button")],
  },
  journal: {
    label: "Blog articles",
    copy: [TITLE, t("intro", "Introduction", { long: true }), t("linkLabel", "Link text")],
  },
  newsletter: {
    label: "Newsletter sign-up",
    copy: [t("title", "Heading (optional)"), t("body", "Text (optional)", { long: true })],
  },
};

export type SectionView = {
  id: string;
  type: string;
  label: string;
  enabled: boolean;
  settings: Record<string, unknown>;
  text: Partial<Record<Locale, Record<string, string>>>;
};

export async function listHomepageSections(actor: StaffActor) {
  authorize(actor, "content:view");
  const [rows, products, destinations] = await Promise.all([
    db.homepageSection.findMany({ orderBy: { sortOrder: "asc" } }),
    db.product.findMany({
      where: { deletedAt: null, status: "PUBLISHED" },
      orderBy: [{ isFeatured: "desc" }, { featuredOrder: "asc" }, { code: "asc" }],
      select: {
        id: true,
        type: true,
        code: true,
        isFeatured: true,
        translations: { where: { locale: "en" }, select: { title: true } },
        primaryDestination: { select: { translations: { where: { locale: "en" }, select: { name: true } } } },
        coverAsset: { select: { storageKey: true, bucket: true } },
      },
    }),
    db.destination.findMany({
      where: { deletedAt: null },
      select: { key: true, translations: { where: { locale: "en" }, select: { name: true } } },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  const sections: SectionView[] = rows.map((r) => {
    const raw = (r.translations ?? {}) as Record<string, Record<string, unknown>>;
    const text: SectionView["text"] = {};
    for (const l of locales)
      if (raw[l])
        text[l] = Object.fromEntries(
          Object.entries(raw[l])
            .filter(([k]) => k !== "status")
            .map(([k, v]) => [k, typeof v === "string" ? v : ""]),
        );
    return {
      id: r.id,
      type: r.type,
      label: SECTION_TYPES[r.type]?.label ?? r.type,
      enabled: r.enabled,
      settings: (r.settings ?? {}) as Record<string, unknown>,
      text,
    };
  });
  const present = new Set(rows.map((r) => r.type));
  return {
    sections,
    addable: Object.entries(SECTION_TYPES)
      .filter(([type]) => !present.has(type))
      .map(([type, s]) => ({ type, label: s.label })),
    destinations: destinations.map((d) => ({ key: d.key, name: d.translations[0]?.name ?? d.key })),
    products: products.map((p) => ({
      id: p.id,
      type: p.type,
      code: p.code,
      title: p.translations[0]?.title ?? p.code,
      destination: p.primaryDestination.translations[0]?.name ?? "",
      image: mediaUrl(p.coverAsset),
      isFeatured: p.isFeatured,
    })),
  };
}

/** Section types that can carry a photo (D-062). */
export const PHOTO_SECTIONS = ["hero", "intro", "why_us", "tailor_made_cta", "newsletter"];

/** Hero focus points offered in the dashboard (CSS object-position values). */
export const HERO_POSITIONS = ["center", "top", "bottom", "left", "right", "left top", "right top", "left bottom", "right bottom"] as const;

const settingsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).optional(),
  keys: z.array(z.string().max(64)).max(12).optional(),
  productIds: z.array(z.string().max(32)).max(12).optional(),
  posterAssetId: z.string().max(32).optional(),
  videoAssetId: z.string().max(32).optional(),
  mobileAssetId: z.string().max(32).optional(),
  mediaType: z.enum(["video", "image"]).optional(),
  overlay: z.coerce.number().int().min(0).max(90).optional(),
  position: z.enum(HERO_POSITIONS).optional(),
});
const saveSchema = z.object({
  enabled: z.boolean(),
  settings: settingsSchema.default({}),
  text: z.partialRecord(z.enum(locales), z.record(z.string(), z.string().max(4000))).default({}),
});

export async function saveHomepageSection(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "content:publish");
  const input = saveSchema.parse(raw);
  const row = await db.homepageSection.findUnique({ where: { id } });
  if (!row) throw new EditError("This section no longer exists.");
  const def = SECTION_TYPES[row.type];
  if (!def) throw new EditError("Unknown section type.");
  const s = input.settings;
  for (const [field, kind] of [
    ["posterAssetId", "IMAGE"],
    ["mobileAssetId", "IMAGE"],
    ["videoAssetId", "VIDEO"],
  ] as const) {
    const v = s[field];
    if (v && !(await db.mediaAsset.count({ where: { id: v, kind, deletedAt: null } })))
      throw new EditError("The chosen file no longer exists.");
  }
  const settings: Record<string, unknown> = {};
  if (PHOTO_SECTIONS.includes(row.type) && s.posterAssetId) settings.posterAssetId = s.posterAssetId;
  if (row.type === "hero") {
    if (s.videoAssetId) settings.videoAssetId = s.videoAssetId;
    if (s.mobileAssetId) settings.mobileAssetId = s.mobileAssetId;
    settings.mediaType = s.mediaType ?? (s.videoAssetId ? "video" : "image");
    if (settings.mediaType === "video" && !s.videoAssetId) throw new EditError("Choose a video, or switch the hero to a photo.");
    settings.overlay = s.overlay ?? 45;
    settings.position = s.position ?? "center";
  }
  if (["featured_tours", "featured_excursions", "destinations", "testimonials", "reels", "experiences", "travel_guide", "journal"].includes(row.type))
    settings.limit = s.limit ?? (row.type === "destinations" ? 8 : row.type === "featured_tours" ? 4 : 3);
  if (row.type === "destinations") settings.keys = s.keys ?? [];
  if (row.type === "featured_tours" || row.type === "featured_excursions") {
    // Hand-picked cards in this order; none picked falls back to the products marked Featured.
    const ids = [...new Set(s.productIds ?? [])];
    const type = row.type === "featured_tours" ? "TOUR" : "EXCURSION";
    if (ids.length && (await db.product.count({ where: { id: { in: ids }, type, deletedAt: null } })) !== ids.length)
      throw new EditError(`One of the chosen ${type === "TOUR" ? "tours" : "excursions"} no longer exists.`);
    settings.productIds = ids;
  }

  const required = def.copy.filter((f) => f.required);
  const translations: Record<string, Record<string, string>> = {};
  for (const l of locales) {
    const e = input.text[l] ?? {};
    const entry: Record<string, string> = {};
    for (const f of def.copy) {
      const v = (e[f.name] ?? "").trim();
      if (!v) continue;
      entry[f.name] = f.href ? checkHref(v) : v;
    }
    if (required.length === 0) translations[l] = { ...entry, status: "PUBLISHED" };
    else if (Object.keys(entry).length)
      translations[l] = { ...entry, status: required.every((f) => entry[f.name]) ? "PUBLISHED" : "DRAFT" };
  }
  await db.$transaction(async (tx) => {
    await tx.homepageSection.update({
      where: { id },
      data: { enabled: input.enabled, settings: settings as object, translations },
    });
    await setMediaUsage(tx, "HomepageSection", id, {
      posterAssetId: (settings.posterAssetId as string) ?? null,
      videoAssetId: (settings.videoAssetId as string) ?? null,
      mobileAssetId: (settings.mobileAssetId as string) ?? null,
    });
    await audit(
      {
        actorId: actor.userId,
        action: "homepage.section",
        entityType: "HomepageSection",
        entityId: id,
        after: { enabled: input.enabled },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export async function moveHomepageSection(actor: StaffActor, id: string, direction: "up" | "down") {
  authorize(actor, "content:publish");
  const rows = await db.homepageSection.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true } });
  const i = rows.findIndex((r) => r.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j]!, rows[i]!];
  await db.$transaction(
    rows.map((r, n) => db.homepageSection.update({ where: { id: r.id }, data: { sortOrder: n } })),
  );
  await audit({
    actorId: actor.userId,
    action: "homepage.reorder",
    entityType: "HomepageSection",
    entityId: id,
    ipAddress: actor.ipAddress,
  });
}

export async function addHomepageSection(actor: StaffActor, type: string) {
  authorize(actor, "content:publish");
  if (!SECTION_TYPES[type]) throw new EditError("Unknown section type.");
  if (await db.homepageSection.count({ where: { type } }))
    throw new EditError("This section is already on the homepage.");
  const last = await db.homepageSection.aggregate({ _max: { sortOrder: true } });
  const row = await db.homepageSection.create({
    data: {
      type,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
      enabled: false,
      settings: {},
      translations: {},
    },
  });
  await audit({
    actorId: actor.userId,
    action: "homepage.add",
    entityType: "HomepageSection",
    entityId: row.id,
    after: { type },
    ipAddress: actor.ipAddress,
  });
  return row.id;
}

export async function removeHomepageSection(actor: StaffActor, id: string) {
  authorize(actor, "content:publish");
  await db.$transaction(async (tx) => {
    await tx.homepageSection.delete({ where: { id } }).catch(() => {
      throw new EditError("This section no longer exists.");
    });
    await setMediaUsage(tx, "HomepageSection", id, { posterAssetId: null, videoAssetId: null });
    await audit(
      {
        actorId: actor.userId,
        action: "homepage.remove",
        entityType: "HomepageSection",
        entityId: id,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}
