import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { locales } from "@/i18n/config";
import { richTextFromText, richTextToLines } from "@/lib/content/rich-text";
import { isSlug, slugify } from "@/lib/slug";
import { publicPath, recordMove, resolveSlug } from "@/server/modules/content/slugs";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { mediaUrl } from "@/server/modules/media/urls";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { EditError } from "./errors";

/** Destinations and categories editor (Phase 6). Every function checks its permission and is audited. */

const isLocaleKey = (l: string) => (locales as readonly string[]).includes(l);

export async function listDestinationsForStaff(actor: StaffActor) {
  authorize(actor, "destination:view");
  const rows = await db.destination.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: {
      id: true,
      key: true,
      status: true,
      sortOrder: true,
      isFeatured: true,
      heroAsset: { select: { storageKey: true, bucket: true } },
      translations: { select: { locale: true, name: true, status: true, slug: true } },
      _count: { select: { primaryProducts: { where: { deletedAt: null } } } },
    },
  });
  return rows.map((d) => ({
    id: d.id,
    key: d.key,
    status: d.status,
    sortOrder: d.sortOrder,
    isFeatured: d.isFeatured,
    name: d.translations.find((t) => t.locale === "en")?.name ?? d.key,
    languages: d.translations.filter((t) => t.status === "PUBLISHED").map((t) => t.locale),
    hero: mediaUrl(d.heroAsset),
    products: d._count.primaryProducts,
    liveSlug:
      d.status === "PUBLISHED"
        ? (d.translations.find((t) => t.locale === "en" && t.status === "PUBLISHED")?.slug ?? null)
        : null,
  }));
}

const keySchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z][a-z0-9-]{1,40}$/,
    "Use 2 to 41 lower-case letters, numbers or hyphens, starting with a letter",
  );

export async function createDestination(actor: StaffActor, raw: unknown) {
  authorize(actor, "destination:create");
  const input = z
    .object({ name: z.string().trim().min(2, "Enter a name").max(160), key: z.string().trim().default("") })
    .parse(raw);
  const key = keySchema.parse(input.key || slugify(input.name).replace(/[^a-z0-9-]/g, ""));
  if (await db.destination.findUnique({ where: { key } }))
    throw new EditError("A destination with this key already exists.");
  const slug = slugify(input.name);
  if (await db.destinationTranslation.findFirst({ where: { locale: "en", slug } }))
    throw new EditError("Another destination already uses this address.");
  const max = await db.destination.aggregate({ _max: { sortOrder: true } });
  const d = await db.destination.create({
    data: {
      key,
      status: "DRAFT",
      sortOrder: (max._max.sortOrder ?? 0) + 1,
      translations: { create: { locale: "en", name: input.name, slug, status: "DRAFT" } },
    },
  });
  await audit({
    actorId: actor.userId,
    action: "destination.create",
    entityType: "Destination",
    entityId: d.id,
    after: { key },
    ipAddress: actor.ipAddress,
  });
  return { id: d.id };
}

export async function getDestinationForEdit(actor: StaffActor, id: string) {
  authorize(actor, "destination:view");
  const d = await db.destination.findFirst({
    where: { id, deletedAt: null },
    include: {
      translations: true,
      heroAsset: { select: { id: true, storageKey: true, bucket: true, originalFilename: true } },
      bannerAsset: { select: { id: true, storageKey: true, bucket: true, originalFilename: true } },
      _count: { select: { primaryProducts: { where: { deletedAt: null } } } },
    },
  });
  if (!d) return null;
  return {
    id: d.id,
    key: d.key,
    status: d.status,
    sortOrder: d.sortOrder,
    isFeatured: d.isFeatured,
    latitude: d.latitude?.toString() ?? "",
    longitude: d.longitude?.toString() ?? "",
    banner: d.bannerAsset
      ? { id: d.bannerAsset.id, url: mediaUrl(d.bannerAsset)!, name: d.bannerAsset.originalFilename }
      : null,
    hero: d.heroAsset
      ? { id: d.heroAsset.id, url: mediaUrl(d.heroAsset)!, name: d.heroAsset.originalFilename }
      : null,
    products: d._count.primaryProducts,
    translations: Object.fromEntries(
      d.translations.map((t) => [
        t.locale,
        {
          name: t.name,
          slug: t.slug,
          intro: t.intro ?? "",
          body: richTextToLines(t.body),
          bestTimeToVisit: t.bestTimeToVisit ?? "",
          seoTitle: t.seoTitle ?? "",
          seoDescription: t.seoDescription ?? "",
          status: t.status,
        },
      ]),
    ) as Record<string, DestinationTextForm & { status: string }>,
  };
}
export type DestinationForEdit = NonNullable<Awaited<ReturnType<typeof getDestinationForEdit>>>;
export type DestinationTextForm = {
  name: string;
  slug: string;
  intro: string;
  body: string;
  bestTimeToVisit: string;
  seoTitle: string;
  seoDescription: string;
};

const text = (max: number) => z.string().trim().max(max).default("");
const destinationTextSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(160),
  slug: z.string().trim().max(160).default(""),
  intro: text(1000),
  body: text(20000),
  bestTimeToVisit: text(2000),
  seoTitle: text(160),
  seoDescription: text(320),
  status: z.enum(["DRAFT", "PUBLISHED"]),
});

export async function saveDestinationText(actor: StaffActor, id: string, locale: string, raw: unknown) {
  authorize(actor, "destination:edit");
  if (!isLocaleKey(locale)) throw new EditError("Unknown language.");
  const input = destinationTextSchema.parse(raw);
  const current = await db.destinationTranslation.findUnique({
    where: { destinationId_locale: { destinationId: id, locale } },
    select: { status: true, slug: true },
  });
  if (input.status === "PUBLISHED" || current?.status === "PUBLISHED")
    authorize(actor, "destination:publish");
  if (input.status === "PUBLISHED" && !input.intro)
    throw new EditError("Add an introduction before publishing this language.");
  if (!(await db.destination.count({ where: { id, deletedAt: null } })))
    throw new EditError("This destination no longer exists.");
  const slug = await resolveSlug("destination", locale, { slug: input.slug || current?.slug || "", title: input.name }, id);
  const data = {
    name: input.name,
    slug,
    intro: input.intro || null,
    body: richTextFromText(input.body) ?? Prisma.DbNull,
    bestTimeToVisit: input.bestTimeToVisit || null,
    seoTitle: input.seoTitle || null,
    seoDescription: input.seoDescription || null,
    status: input.status,
  };
  await db.$transaction(async (tx) => {
    if (current?.status === "PUBLISHED" && current.slug !== slug)
      await recordMove(tx, publicPath("destination", locale, current.slug), publicPath("destination", locale, slug));
    await tx.destinationTranslation.upsert({
      where: { destinationId_locale: { destinationId: id, locale } },
      create: { destinationId: id, locale, ...data },
      update: data,
    });
    await audit(
      {
        actorId: actor.userId,
        action: "destination.translation",
        entityType: "Destination",
        entityId: id,
        after: { locale, status: input.status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

const coord = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().min(min).max(max).nullable());
const destinationSettingsSchema = z.object({
  heroAssetId: z.preprocess((v) => (v === "" ? null : v), z.string().max(32).nullable()),
  bannerAssetId: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().max(32).nullable()),
  latitude: coord(-90, 90),
  longitude: coord(-180, 180),
  sortOrder: z.coerce.number().int().min(0).max(10000),
  isFeatured: z.preprocess((v) => v === true || v === "on", z.boolean()).default(false),
});

export async function saveDestinationSettings(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "destination:edit");
  const input = destinationSettingsSchema.parse(raw);
  for (const photo of [input.heroAssetId, input.bannerAssetId])
    if (photo && !(await db.mediaAsset.count({ where: { id: photo, deletedAt: null, kind: "IMAGE" } })))
      throw new EditError("This photo no longer exists.");
  if (!(await db.destination.count({ where: { id, deletedAt: null } })))
    throw new EditError("This destination no longer exists.");
  await db.destination.update({
    where: { id },
    data: {
      heroAssetId: input.heroAssetId,
      bannerAssetId: input.bannerAssetId,
      latitude: input.latitude === null ? null : input.latitude.toFixed(6),
      longitude: input.longitude === null ? null : input.longitude.toFixed(6),
      sortOrder: input.sortOrder,
      isFeatured: input.isFeatured,
    },
  });
  await audit({
    actorId: actor.userId,
    action: "destination.settings",
    entityType: "Destination",
    entityId: id,
    ipAddress: actor.ipAddress,
  });
}

export async function setDestinationStatus(
  actor: StaffActor,
  id: string,
  status: "PUBLISHED" | "UNPUBLISHED",
) {
  authorize(actor, "destination:publish");
  const d = await getDestinationForEdit(actor, id);
  if (!d) throw new EditError("This destination no longer exists.");
  if (status === "PUBLISHED") {
    if (!Object.values(d.translations).some((t) => t.status === "PUBLISHED"))
      throw new EditError("Publish the texts in at least one language first.");
    if (!d.hero) throw new EditError("Choose a main photo first.");
  }
  await db.destination.update({ where: { id }, data: { status } });
  await audit({
    actorId: actor.userId,
    action: `destination.${status === "PUBLISHED" ? "publish" : "unpublish"}`,
    entityType: "Destination",
    entityId: id,
    before: { status: d.status },
    after: { status },
    ipAddress: actor.ipAddress,
  });
}

export async function archiveDestination(actor: StaffActor, id: string) {
  authorize(actor, "destination:delete");
  const d = await db.destination.findFirst({
    where: { id, deletedAt: null },
    select: {
      key: true,
      _count: { select: { primaryProducts: { where: { deletedAt: null } }, products: true } },
    },
  });
  if (!d) throw new EditError("This destination no longer exists.");
  if (d._count.primaryProducts > 0)
    throw new EditError(
      `${d._count.primaryProducts} product(s) use this as their main destination. Move them first.`,
    );
  await db.$transaction(async (tx) => {
    await tx.productDestination.deleteMany({ where: { destinationId: id } });
    await tx.destination.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: "ARCHIVED",
        key: `${d.key}-archived-${Date.now().toString(36)}`.slice(0, 64),
      },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "destination.archive",
        entityType: "Destination",
        entityId: id,
        before: { key: d.key },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Categories ─────────────

export async function listCategoriesForStaff(actor: StaffActor) {
  authorize(actor, "product:view");
  const rows = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    include: { translations: true, _count: { select: { products: true } } },
  });
  return rows.map((c) => ({
    id: c.id,
    key: c.key,
    sortOrder: c.sortOrder,
    appliesTo: (c.appliesTo ?? []) as string[],
    products: c._count.products,
    coverAssetId: c.coverAssetId,
    shown: c.status === "PUBLISHED",
    names: Object.fromEntries(
      c.translations.map((t) => [
        t.locale,
        { name: t.name, slug: t.slug, status: t.status, description: t.description ?? "" },
      ]),
    ) as Record<string, { name: string; slug: string; status: string; description: string }>,
  }));
}

const categorySchema = z.object({
  id: z.string().max(32).default(""),
  key: z.string().trim().default(""),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  appliesTo: z.array(z.enum(["TOUR", "EXCURSION"])).min(1, "Choose tours, excursions or both"),
  coverAssetId: z.string().max(32).default(""),
  shown: z.boolean().default(true),
  names: z.partialRecord(
    z.enum(locales),
    z.object({
      name: z.string().trim().max(160),
      description: z.string().trim().max(600).default(""),
      published: z.boolean().default(false),
    }),
  ),
});

/** Creates or updates a category and its names. A published name needs product:publish. */
export async function saveCategory(actor: StaffActor, raw: unknown) {
  authorize(actor, "product:edit");
  const input = categorySchema.parse(raw);
  const en = input.names.en?.name;
  if (!en || en.length < 2) throw new EditError("Enter the English name.");
  const before = input.id
    ? await db.category.findUnique({ where: { id: input.id }, include: { translations: true } })
    : null;
  if (input.id && !before) throw new EditError("This category no longer exists.");
  const key = before?.key ?? keySchema.parse(input.key || slugify(en).replace(/[^a-z0-9-]/g, ""));
  if (!before && (await db.category.findUnique({ where: { key } })))
    throw new EditError("A category with this key already exists.");
  const entries = Object.entries(input.names).filter(([, v]) => v && v.name.length >= 2) as [
    string,
    { name: string; description: string; published: boolean },
  ][];
  const publishing = entries.some(
    ([l, v]) => v.published !== (before?.translations.find((t) => t.locale === l)?.status === "PUBLISHED"),
  );
  if (publishing) authorize(actor, "product:publish");
  for (const [l, v] of entries) {
    const slug = slugify(v.name);
    if (!isSlug(slug)) throw new EditError(`The ${l} name cannot be turned into an address.`);
    const clash = await db.categoryTranslation.findFirst({
      where: { locale: l, slug, ...(before ? { categoryId: { not: before.id } } : {}) },
    });
    if (clash) throw new EditError(`Another category already uses the ${l} name "${v.name}".`);
  }
  const coverAssetId = input.coverAssetId || null;
  if (coverAssetId && !(await db.mediaAsset.count({ where: { id: coverAssetId, kind: "IMAGE", deletedAt: null } })))
    throw new EditError("The chosen photo no longer exists.");
  const status = input.shown ? ("PUBLISHED" as const) : ("UNPUBLISHED" as const);
  if (before && (before.status === "PUBLISHED") !== input.shown) authorize(actor, "product:publish");
  const common = { appliesTo: input.appliesTo, sortOrder: input.sortOrder, coverAssetId, status };
  const id = await db.$transaction(async (tx) => {
    const c = before
      ? await tx.category.update({ where: { id: before.id }, data: common })
      : await tx.category.create({ data: { key, ...common } });
    await tx.categoryTranslation.deleteMany({
      where: { categoryId: c.id, locale: { notIn: entries.map(([l]) => l) } },
    });
    for (const [locale, v] of entries) {
      const data = {
        name: v.name,
        slug: slugify(v.name),
        description: v.description || null,
        status: v.published ? ("PUBLISHED" as const) : ("DRAFT" as const),
      };
      await tx.categoryTranslation.upsert({
        where: { categoryId_locale: { categoryId: c.id, locale } },
        create: { categoryId: c.id, locale, ...data },
        update: data,
      });
    }
    await audit(
      {
        actorId: actor.userId,
        action: before ? "category.update" : "category.create",
        entityType: "Category",
        entityId: c.id,
        after: { key, languages: entries.map(([l]) => l) },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
    return c.id;
  });
  return { id };
}

export async function deleteCategory(actor: StaffActor, id: string) {
  authorize(actor, "product:delete");
  const c = await db.category.findUnique({
    where: { id },
    select: { key: true, _count: { select: { products: true } } },
  });
  if (!c) throw new EditError("This category no longer exists.");
  if (c._count.products > 0)
    throw new EditError(`${c._count.products} product(s) use this category. Remove it from them first.`);
  await db.category.delete({ where: { id } });
  await audit({
    actorId: actor.userId,
    action: "category.delete",
    entityType: "Category",
    entityId: id,
    before: { key: c.key },
    ipAddress: actor.ipAddress,
  });
}

/** Moves a destination one place earlier or later in the website order (renumbers 1..n). */
export async function moveDestination(actor: StaffActor, id: string, direction: "up" | "down") {
  authorize(actor, "destination:edit");
  const list = await db.destination.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { id: true },
  });
  const i = list.findIndex((d) => d.id === id);
  if (i < 0) throw new EditError("This destination no longer exists.");
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j]!, list[i]!];
  await db.$transaction(async (tx) => {
    for (const [n, d] of list.entries())
      await tx.destination.update({ where: { id: d.id }, data: { sortOrder: n + 1 } });
    await audit(
      {
        actorId: actor.userId,
        action: "destination.reorder",
        entityType: "Destination",
        entityId: id,
        after: { direction },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}
