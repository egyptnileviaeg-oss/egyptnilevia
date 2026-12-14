import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { locales, type Locale } from "@/i18n/config";
import { richTextFromText, richTextToLines } from "@/lib/content/rich-text";
import { slugify } from "@/lib/slug";
import { publicPath, recordMove, resolveSlug } from "@/server/modules/content/slugs";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { generateDepartures } from "@/server/modules/booking/departures";
import { mediaUrl } from "@/server/modules/media/urls";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { EditError } from "./errors";

/**
 * Tours and excursions editor (Phase 6). Every function checks the actor's permission first and writes
 * an audit entry. Public pages show a product only when it is PUBLISHED and the language's text is
 * PUBLISHED, so drafts can be prepared safely.
 */
const PAGE = 30;
const id32 = z.string().min(1).max(32);
const optInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.coerce.number().int().min(min).max(max).nullable(),
  );
const money = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount such as 45 or 45.50");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optDate = z.preprocess((v) => (v === "" ? null : v), isoDate.nullable().optional());

function englishOrFirst<T extends { locale: string }>(rows: T[]): T | undefined {
  return rows.find((r) => r.locale === "en") ?? rows[0];
}

/** Cities (destinations) that have at least one product, for the list's City filter. */
export async function productCityOptions(actor: StaffActor) {
  authorize(actor, "product:view");
  const rows = await db.destination.findMany({
    where: {
      deletedAt: null,
      OR: [
        { primaryProducts: { some: { deletedAt: null } } },
        { products: { some: { product: { deletedAt: null } } } },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { id: true, key: true, translations: { where: { locale: "en" }, select: { name: true } } },
  });
  return rows.map((d) => ({ id: d.id, name: d.translations[0]?.name ?? d.key }));
}

export async function listProductsForStaff(
  actor: StaffActor,
  filter: {
    type?: string;
    status?: string;
    q?: string;
    page?: number;
    featured?: boolean;
    city?: string;
  } = {},
) {
  authorize(actor, "product:view");
  const type = filter.type === "TOUR" || filter.type === "EXCURSION" ? filter.type : undefined;
  const statuses = ["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"] as const;
  const status = statuses.find((s) => s === filter.status);
  const q = filter.q?.trim().slice(0, 100);
  const city = filter.city?.slice(0, 32);
  const where: Prisma.ProductWhereInput = {
    deletedAt: null,
    ...(city
      ? { OR: [{ primaryDestinationId: city }, { destinations: { some: { destinationId: city } } }] }
      : {}),
    ...(filter.featured ? { isFeatured: true } : {}),
    ...(type ? { type } : {}),
    // Nile cruises are listed on their own dashboard page, not under Tours.
    ...(type === "TOUR" ? { categories: { none: { category: { key: "nile-cruises" } } } } : {}),
    ...(status ? { status } : {}),
    ...(q
      ? {
          AND: [
            {
              OR: [
                { code: { contains: q.toUpperCase() } },
                { translations: { some: { title: { contains: q } } } },
              ],
            },
          ],
        }
      : {}),
  };
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: filter.featured ? [{ featuredOrder: "asc" }, { createdAt: "asc" }] : { updatedAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        code: true,
        type: true,
        status: true,
        bookingMode: true,
        updatedAt: true,
        isFeatured: true,
        translations: { select: { locale: true, title: true, status: true, slug: true } },
        primaryDestination: { select: { key: true } },
        coverAsset: { select: { storageKey: true, bucket: true } },
        priceTiers: { select: { amount: true, paxType: true } },
        _count: { select: { departures: { where: { startsAt: { gt: new Date() }, status: "OPEN" } } } },
      },
    }),
    db.product.count({ where }),
  ]);
  return {
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    total,
    rows: rows.map((p) => ({
      id: p.id,
      code: p.code,
      type: p.type,
      status: p.status,
      bookingMode: p.bookingMode,
      updatedAt: p.updatedAt,
      isFeatured: p.isFeatured,
      /** English slug when the English text is live, for "View on website". */
      liveSlug:
        p.status === "PUBLISHED"
          ? (p.translations.find((t) => t.locale === "en" && t.status === "PUBLISHED")?.slug ?? null)
          : null,
      title: englishOrFirst(p.translations)?.title ?? "(no title)",
      languages: p.translations.filter((t) => t.status === "PUBLISHED").map((t) => t.locale),
      destination: p.primaryDestination.key,
      cover: mediaUrl(p.coverAsset),
      adultPrice: p.priceTiers.find((t) => t.paxType === "ADULT")?.amount.toFixed(2) ?? null,
      openDepartures: p._count.departures,
    })),
  };
}

export async function productFormOptions() {
  const [destinations, categories] = await Promise.all([
    db.destination.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: { id: true, key: true, translations: { where: { locale: "en" }, select: { name: true } } },
    }),
    db.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, key: true, translations: { where: { locale: "en" }, select: { name: true } } },
    }),
  ]);
  return {
    destinations: destinations.map((d) => ({ id: d.id, name: d.translations[0]?.name ?? d.key })),
    // Nile cruises is chosen with the Type field ("Nile cruise"), not as a category box.
    categories: categories
      .filter((c) => c.key !== "nile-cruises")
      .map((c) => ({ id: c.id, name: c.translations[0]?.name ?? c.key })),
  };
}

async function nextCode(type: "TOUR" | "EXCURSION", destinationKey: string, tx: Prisma.TransactionClient) {
  const prefix = `${type === "TOUR" ? "TOUR" : "EXC"}-${destinationKey
    .replace(/[^a-z]/gi, "")
    .slice(0, 3)
    .toUpperCase()}-`;
  const last = await tx.product.findMany({ where: { code: { startsWith: prefix } }, select: { code: true } });
  const n = Math.max(0, ...last.map((p) => Number(p.code.slice(prefix.length)) || 0)) + 1;
  return `${prefix}${String(n).padStart(3, "0")}`;
}

async function uniqueSlug(
  locale: string,
  wanted: string,
  productId: string | null,
  tx: Prisma.TransactionClient,
) {
  let slug = wanted || "trip";
  for (let i = 2; ; i++) {
    const clash = await tx.productTranslation.findFirst({
      where: { locale, slug, ...(productId ? { productId: { not: productId } } : {}) },
      select: { id: true },
    });
    if (!clash) return slug;
    slug = `${wanted}-${i}`;
  }
}

const createSchema = z.object({
  type: z.enum(["TOUR", "EXCURSION"]),
  primaryDestinationId: id32,
  title: z.string().trim().min(3, "Enter a title of at least 3 characters").max(200),
});

export async function createProduct(actor: StaffActor, raw: unknown): Promise<{ id: string }> {
  authorize(actor, "product:create");
  const input = createSchema.parse(raw);
  const destination = await db.destination.findFirst({
    where: { id: input.primaryDestinationId, deletedAt: null },
    select: { id: true, key: true },
  });
  if (!destination) throw new EditError("Choose a destination.");
  return db.$transaction(async (tx) => {
    const code = await nextCode(input.type, destination.key, tx);
    const product = await tx.product.create({
      data: {
        code,
        type: input.type,
        bookingMode: "ON_REQUEST",
        primaryDestinationId: destination.id,
        destinations: { create: [{ destinationId: destination.id }] },
        status: "DRAFT",
        translations: {
          create: {
            locale: "en",
            title: input.title,
            slug: await uniqueSlug("en", slugify(input.title), null, tx),
            status: "DRAFT",
          },
        },
      },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "product.create",
        entityType: "Product",
        entityId: product.id,
        after: { code, type: input.type },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
    return { id: product.id };
  });
}

/** Everything the editor needs. Money is returned as two-decimal strings. */
export async function getProductForEdit(actor: StaffActor, id: string) {
  authorize(actor, "product:view");
  const p = await db.product.findFirst({
    where: { id, deletedAt: null },
    include: {
      translations: true,
      destinations: { select: { destinationId: true } },
      categories: { select: { categoryId: true, category: { select: { key: true } } } },
      itinerary: { orderBy: [{ dayNumber: "asc" }, { sortOrder: "asc" }] },
      priceTiers: { orderBy: [{ priority: "desc" }, { paxType: "asc" }] },
      options: { orderBy: { sortOrder: "asc" } },
      pickupPoints: { orderBy: { name: "asc" }, include: { _count: { select: { bookings: true } } } },
      gallery: {
        orderBy: { sortOrder: "asc" },
        include: {
          asset: { select: { id: true, storageKey: true, bucket: true, originalFilename: true, kind: true } },
        },
      },
      coverAsset: { select: { id: true, storageKey: true, bucket: true, originalFilename: true } },
      availabilityRules: { orderBy: { id: "asc" } },
      primaryDestination: { select: { key: true } },
    },
  });
  if (!p) return null;
  const blackouts = await db.blackoutDate.findMany({
    where: { productId: p.id, date: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
    orderBy: { date: "asc" },
  });
  const d = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : "");
  return {
    id: p.id,
    code: p.code,
    type: p.categories.some((x) => x.category.key === CRUISE_CATEGORY) ? ("CRUISE" as const) : p.type,
    status: p.status,
    bookingMode: p.bookingMode,
    primaryDestinationId: p.primaryDestinationId,
    destinationKey: p.primaryDestination.key,
    destinationIds: p.destinations.map((x) => x.destinationId),
    categoryIds: p.categories.map((x) => x.categoryId),
    durationMinutes: p.durationMinutes,
    durationDays: p.durationDays,
    pricingModel: p.pricingModel,
    minParticipants: p.minParticipants,
    maxParticipants: p.maxParticipants,
    minAge: p.minAge,
    childAgeMin: p.childAgeMin,
    childAgeMax: p.childAgeMax,
    cutoffHours: p.cutoffHours,
    depositType: p.depositType,
    depositValue: p.depositValue?.toFixed(2) ?? "",
    isFeatured: p.isFeatured,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    translations: Object.fromEntries(
      p.translations.map((t) => [
        t.locale,
        {
          title: t.title,
          slug: t.slug,
          summary: t.summary ?? "",
          description: richTextToLines(t.description),
          included: Array.isArray(t.included) ? (t.included as string[]).join("\n") : "",
          excluded: Array.isArray(t.excluded) ? (t.excluded as string[]).join("\n") : "",
          importantInfo: richTextToLines(t.importantInfo),
          requirements: richTextToLines(t.participantRequirements),
          meetingInfo: t.meetingInfo ?? "",
          cancellationPolicy: richTextToLines(t.cancellationPolicy),
          seoTitle: t.seoTitle ?? "",
          seoDescription: t.seoDescription ?? "",
          status: t.status,
        },
      ]),
    ) as Partial<Record<Locale, TranslationForm & { status: string }>>,
    itinerary: p.itinerary.map((s) => ({
      id: s.id,
      dayNumber: s.dayNumber,
      startTime: s.startTime ?? "",
      translations: (s.translations ?? {}) as Record<string, { title?: string; text?: string }>,
    })),
    priceTiers: p.priceTiers.map((t) => ({
      label: t.label ?? "",
      paxType: t.paxType ?? "",
      minGroupSize: t.minGroupSize ?? "",
      maxGroupSize: t.maxGroupSize ?? "",
      validFrom: d(t.validFrom),
      validTo: d(t.validTo),
      amount: t.amount.toFixed(2),
      priority: t.priority,
    })),
    options: p.options.map((o) => ({
      id: o.id,
      pricingModel: o.pricingModel,
      amount: o.amount.toFixed(2),
      required: o.required,
      maxQuantity: o.maxQuantity ?? "",
      active: o.active,
      translations: (o.translations ?? {}) as Record<string, { name?: string; description?: string }>,
    })),
    pickupPoints: p.pickupPoints.map((x) => ({
      id: x.id,
      name: x.name,
      type: x.type,
      destinationId: x.destinationId,
      pickupTimeOffsetMin: x.pickupTimeOffsetMin ?? "",
      extraFee: x.extraFee?.toFixed(2) ?? "",
      bookings: x._count.bookings,
    })),
    cover: p.coverAsset
      ? { id: p.coverAsset.id, url: mediaUrl(p.coverAsset)!, name: p.coverAsset.originalFilename }
      : null,
    gallery: p.gallery
      .filter((g) => g.asset.kind === "IMAGE")
      .map((g) => ({ id: g.asset.id, url: mediaUrl(g.asset)!, name: g.asset.originalFilename })),
    videos: p.gallery
      .filter((g) => g.asset.kind === "VIDEO")
      .map((g) => ({ id: g.asset.id, url: mediaUrl(g.asset)!, name: g.asset.originalFilename })),
    rules: p.availabilityRules.map((r) => ({
      id: r.id,
      kind: r.kind,
      daysOfWeek: (r.daysOfWeek ?? []) as number[],
      dateFrom: d(r.dateFrom),
      dateTo: d(r.dateTo),
      specificDates: (r.specificDates ?? []) as string[],
      startTimes: (r.startTimes ?? []) as string[],
      capacity: r.capacity,
      active: r.active,
    })),
    blackouts: blackouts.map((b) => ({ id: b.id, date: d(b.date), reason: b.reason ?? "" })),
  };
}
export type ProductForEdit = NonNullable<Awaited<ReturnType<typeof getProductForEdit>>>;

// ───────────── Settings ─────────────

const CRUISE_CATEGORY = "nile-cruises";

const settingsSchema = z
  .object({
    /** CRUISE is stored as a TOUR in the Nile cruises category: it then shows only on the Nile Cruises page. */
    type: z.enum(["TOUR", "EXCURSION", "CRUISE"]),
    bookingMode: z.enum(["INSTANT", "ON_REQUEST"]),
    primaryDestinationId: id32,
    destinationIds: z.array(id32).max(20).default([]),
    categoryIds: z.array(id32).max(20).default([]),
    durationMinutes: optInt(10, 24 * 60),
    durationDays: optInt(1, 60),
    pricingModel: z.enum(["PER_PERSON", "PER_GROUP", "PRIVATE_FLAT"]),
    minParticipants: z.coerce.number().int().min(1).max(500),
    maxParticipants: optInt(1, 500),
    minAge: optInt(0, 99),
    childAgeMin: z.coerce.number().int().min(0).max(17),
    childAgeMax: z.coerce.number().int().min(0).max(17),
    cutoffHours: z.coerce
      .number()
      .int()
      .min(0)
      .max(24 * 30),
    depositType: z.preprocess((v) => (v === "" ? null : v), z.enum(["PERCENTAGE", "FIXED"]).nullable()),
    depositValue: z.preprocess((v) => (v === "" ? null : v), money.nullable()),
    isFeatured: z.coerce.boolean().default(false),
  })
  .refine((v) => v.childAgeMin <= v.childAgeMax, {
    message: "The child age range is the wrong way round.",
    path: ["childAgeMax"],
  })
  .refine((v) => v.maxParticipants === null || v.maxParticipants >= v.minParticipants, {
    message: "The largest group is smaller than the smallest group.",
    path: ["maxParticipants"],
  })
  .refine((v) => !v.depositType || v.depositValue !== null, {
    message: "Enter the deposit amount.",
    path: ["depositValue"],
  })
  .refine((v) => v.depositType !== "PERCENTAGE" || Number(v.depositValue) <= 100, {
    message: "A percentage deposit cannot be more than 100.",
    path: ["depositValue"],
  });

export async function updateProductSettings(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "product:edit");
  const input = settingsSchema.parse(raw);
  const before = await db.product.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, bookingMode: true, pricingModel: true, type: true },
  });
  if (!before) throw new EditError("This product no longer exists.");
  const destinations = [...new Set([input.primaryDestinationId, ...input.destinationIds])];
  const found = await db.destination.count({ where: { id: { in: destinations }, deletedAt: null } });
  if (found !== destinations.length) throw new EditError("Choose destinations from the list.");
  const cruiseId = (await db.category.findUnique({ where: { key: CRUISE_CATEGORY }, select: { id: true } }))
    ?.id;
  const categories = [...new Set(input.categoryIds)].filter((c) => c !== cruiseId);
  if (input.type === "CRUISE") {
    if (!cruiseId) throw new EditError("Create the Nile cruises category first (key nile-cruises).");
    categories.push(cruiseId);
  }
  if ((await db.category.count({ where: { id: { in: categories } } })) !== categories.length)
    throw new EditError("Choose categories from the list.");
  const type = input.type === "CRUISE" ? "TOUR" : input.type;
  await db.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: {
        type,
        bookingMode: input.bookingMode,
        primaryDestinationId: input.primaryDestinationId,
        durationMinutes: input.durationMinutes,
        durationDays: input.durationDays,
        pricingModel: input.pricingModel,
        minParticipants: input.minParticipants,
        maxParticipants: input.maxParticipants,
        minAge: input.minAge,
        childAgeMin: input.childAgeMin,
        childAgeMax: input.childAgeMax,
        cutoffHours: input.cutoffHours,
        depositType: input.depositType,
        depositValue: input.depositType ? input.depositValue : null,
        isFeatured: input.isFeatured,
      },
    });
    await tx.productDestination.deleteMany({ where: { productId: id } });
    await tx.productDestination.createMany({
      data: destinations.map((destinationId) => ({ productId: id, destinationId })),
    });
    await tx.productCategory.deleteMany({ where: { productId: id } });
    if (categories.length)
      await tx.productCategory.createMany({
        data: categories.map((categoryId) => ({ productId: id, categoryId })),
      });
    await audit(
      {
        actorId: actor.userId,
        action: "product.settings",
        entityType: "Product",
        entityId: id,
        before: { bookingMode: before.bookingMode, pricingModel: before.pricingModel, type: before.type },
        after: { bookingMode: input.bookingMode, pricingModel: input.pricingModel, type: input.type },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Texts per language ─────────────

export type TranslationForm = {
  title: string;
  slug: string;
  summary: string;
  description: string;
  included: string;
  excluded: string;
  importantInfo: string;
  requirements: string;
  meetingInfo: string;
  cancellationPolicy: string;
  seoTitle: string;
  seoDescription: string;
};

const text = (max: number) => z.string().trim().max(max).default("");
const translationSchema = z.object({
  title: z.string().trim().min(3, "Enter a title of at least 3 characters").max(200),
  slug: z.string().trim().max(160).default(""),
  summary: text(600),
  description: text(20000),
  included: text(4000),
  excluded: text(4000),
  importantInfo: text(8000),
  requirements: text(4000),
  meetingInfo: text(2000),
  cancellationPolicy: text(4000),
  seoTitle: text(160),
  seoDescription: text(320),
  status: z.enum(["DRAFT", "PUBLISHED"]),
});

const lines = (v: string) =>
  v
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 40);

export async function saveProductTranslation(actor: StaffActor, id: string, locale: string, raw: unknown) {
  authorize(actor, "product:edit");
  if (!(locales as readonly string[]).includes(locale)) throw new EditError("Unknown language.");
  const input = translationSchema.parse(raw);
  const current = await db.productTranslation.findUnique({
    where: { productId_locale: { productId: id, locale } },
    select: { status: true, slug: true },
  });
  // Published texts are live, so changing them (or hiding them) needs the same right as publishing.
  if (input.status === "PUBLISHED" || current?.status === "PUBLISHED") authorize(actor, "product:publish");
  // An existing address is kept when the field is emptied, so published links never change by accident.
  const slug = await resolveSlug("product", locale, { slug: input.slug || current?.slug || "", title: input.title }, id);
  if (input.status === "PUBLISHED" && (!input.summary || !input.description))
    throw new EditError("Add a summary and a description before publishing this language.");
  const product = await db.product.findFirst({ where: { id, deletedAt: null }, select: { id: true, type: true } });
  if (!product) throw new EditError("This product no longer exists.");
  await db.$transaction(async (tx) => {
    // A published address that changes keeps working through a 301 (D-071).
    if (current?.status === "PUBLISHED" && current.slug !== slug)
      await recordMove(
        tx,
        publicPath("product", locale, current.slug, product),
        publicPath("product", locale, slug, product),
      );
    const data = {
      title: input.title,
      slug,
      summary: input.summary || null,
      description: richTextFromText(input.description) ?? Prisma.DbNull,
      included: lines(input.included),
      excluded: lines(input.excluded),
      importantInfo: richTextFromText(input.importantInfo) ?? Prisma.DbNull,
      participantRequirements: richTextFromText(input.requirements) ?? Prisma.DbNull,
      meetingInfo: input.meetingInfo || null,
      cancellationPolicy: richTextFromText(input.cancellationPolicy) ?? Prisma.DbNull,
      seoTitle: input.seoTitle || null,
      seoDescription: input.seoDescription || null,
      status: input.status,
      ...(input.status === "PUBLISHED" ? { reviewedById: actor.userId, reviewedAt: new Date() } : {}),
    };
    await tx.productTranslation.upsert({
      where: { productId_locale: { productId: id, locale } },
      create: { productId: id, locale, ...data },
      update: data,
    });
    await tx.product.update({ where: { id }, data: { updatedAt: new Date() } });
    await audit(
      {
        actorId: actor.userId,
        action: "product.translation",
        entityType: "Product",
        entityId: id,
        after: { locale, status: input.status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Itinerary ─────────────

const itinerarySchema = z
  .array(
    z.object({
      dayNumber: optInt(1, 60),
      startTime: z.preprocess(
        (v) => (v === "" ? null : v),
        z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Times look like 08:30")
          .nullable(),
      ),
      title: z.string().trim().min(1, "Every stop needs a title").max(200),
      text: z.string().trim().max(2000).default(""),
    }),
  )
  .max(60);

/** Replaces the stops' order, times and the texts of one language; other languages' texts are kept by position. */
export async function saveItinerary(actor: StaffActor, id: string, locale: string, raw: unknown) {
  authorize(actor, "product:edit");
  if (!(locales as readonly string[]).includes(locale)) throw new EditError("Unknown language.");
  const stops = itinerarySchema.parse(raw);
  const existing = await db.itineraryStop.findMany({
    where: { productId: id },
    orderBy: [{ dayNumber: "asc" }, { sortOrder: "asc" }],
  });
  if (!(await db.product.count({ where: { id, deletedAt: null } })))
    throw new EditError("This product no longer exists.");
  await db.$transaction(async (tx) => {
    await tx.itineraryStop.deleteMany({ where: { productId: id } });
    if (stops.length)
      await tx.itineraryStop.createMany({
        data: stops.map((s, i) => {
          const others = { ...((existing[i]?.translations ?? {}) as Record<string, unknown>) };
          return {
            productId: id,
            dayNumber: s.dayNumber,
            startTime: s.startTime,
            sortOrder: i,
            translations: { ...others, [locale]: { title: s.title, text: s.text } } as Prisma.InputJsonValue,
          };
        }),
      });
    await audit(
      {
        actorId: actor.userId,
        action: "product.itinerary",
        entityType: "Product",
        entityId: id,
        after: { locale, stops: stops.length },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Prices ─────────────

const tierSchema = z
  .object({
    label: z.string().trim().max(120).default(""),
    paxType: z.preprocess((v) => (v === "" ? null : v), z.enum(["ADULT", "CHILD", "INFANT"]).nullable()),
    minGroupSize: optInt(1, 500),
    maxGroupSize: optInt(1, 500),
    validFrom: optDate,
    validTo: optDate,
    amount: money,
    priority: z.coerce.number().int().min(0).max(100).default(0),
  })
  .refine((t) => !t.validFrom || !t.validTo || t.validFrom <= t.validTo, {
    message: "A season ends before it starts.",
  })
  .refine((t) => t.minGroupSize === null || t.maxGroupSize === null || t.minGroupSize <= t.maxGroupSize, {
    message: "A group size range is the wrong way round.",
  });

export async function savePrices(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "product:edit");
  const tiers = z.array(tierSchema).max(60).parse(raw);
  const p = await db.product.findFirst({ where: { id, deletedAt: null }, select: { pricingModel: true } });
  if (!p) throw new EditError("This product no longer exists.");
  if (
    p.pricingModel === "PER_PERSON" &&
    tiers.length > 0 &&
    !tiers.some(
      (t) =>
        (t.paxType === "ADULT" || t.paxType === null) &&
        !t.validFrom &&
        !t.validTo &&
        t.minGroupSize === null,
    )
  )
    throw new EditError(
      "Per-person products need an adult price that applies all year (no season dates, no group size).",
    );
  const bands = tiers.filter((t) => t.minGroupSize !== null || t.maxGroupSize !== null);
  const span = (t: (typeof tiers)[number]) => [t.minGroupSize ?? 1, t.maxGroupSize ?? 500] as const;
  const dates = (t: (typeof tiers)[number]) => [t.validFrom ?? "0000", t.validTo ?? "9999"] as const;
  for (const [i, a] of bands.entries())
    for (const b of bands.slice(i + 1)) {
      const [a1, a2] = span(a),
        [b1, b2] = span(b),
        [ad1, ad2] = dates(a),
        [bd1, bd2] = dates(b);
      if ((a.paxType ?? "") === (b.paxType ?? "") && a1 <= b2 && b1 <= a2 && ad1 <= bd2 && bd1 <= ad2)
        throw new EditError(
          `Group price bands ${a1}–${a2} and ${b1}–${b2} overlap. Each group size needs one price.`,
        );
    }
  if (p.pricingModel !== "PER_PERSON" && tiers.some((t) => t.paxType))
    throw new EditError("Group and private prices are for the whole group: leave the traveller type empty.");
  await db.$transaction(async (tx) => {
    await tx.priceTier.deleteMany({ where: { productId: id } });
    if (tiers.length)
      await tx.priceTier.createMany({
        data: tiers.map((t) => ({
          productId: id,
          label: t.label || null,
          paxType: t.paxType,
          minGroupSize: t.minGroupSize,
          maxGroupSize: t.maxGroupSize,
          validFrom: t.validFrom ? new Date(`${t.validFrom}T00:00:00Z`) : null,
          validTo: t.validTo ? new Date(`${t.validTo}T00:00:00Z`) : null,
          amount: t.amount,
          currency: "USD",
          priority: t.priority,
        })),
      });
    await audit(
      {
        actorId: actor.userId,
        action: "product.prices",
        entityType: "Product",
        entityId: id,
        after: { tiers: tiers.length },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Extras (options) ─────────────

const optionSchema = z.object({
  id: z.string().max(32).optional().default(""),
  pricingModel: z.enum(["PER_PERSON", "PER_GROUP"]),
  amount: money,
  required: z.coerce.boolean().default(false),
  maxQuantity: optInt(1, 100),
  active: z.coerce.boolean().default(true),
  name: z.string().trim().min(2, "Every extra needs a name").max(120),
  description: z.string().trim().max(500).default(""),
});

/** Saves the extras with their names in one language; names in other languages are kept. */
export async function saveOptions(actor: StaffActor, id: string, locale: string, raw: unknown) {
  authorize(actor, "product:edit");
  if (!(locales as readonly string[]).includes(locale)) throw new EditError("Unknown language.");
  const options = z.array(optionSchema).max(30).parse(raw);
  const existing = new Map(
    (await db.productOption.findMany({ where: { productId: id } })).map((o) => [o.id, o]),
  );
  if (!(await db.product.count({ where: { id, deletedAt: null } })))
    throw new EditError("This product no longer exists.");
  await db.$transaction(async (tx) => {
    const keep = new Set<string>();
    for (const [i, o] of options.entries()) {
      const before = o.id ? existing.get(o.id) : undefined;
      const translations = {
        ...((before?.translations ?? {}) as Record<string, unknown>),
        [locale]: { name: o.name, description: o.description },
      } as Prisma.InputJsonValue;
      const data = {
        pricingModel: o.pricingModel,
        amount: o.amount,
        required: o.required,
        maxQuantity: o.maxQuantity,
        active: o.active,
        sortOrder: i,
        translations,
      };
      if (before) {
        keep.add(before.id);
        await tx.productOption.update({ where: { id: before.id }, data });
      } else {
        await tx.productOption.create({ data: { productId: id, currency: "USD", ...data } });
      }
    }
    // Booked extras keep their name and price on the booking, so removed extras can be deleted.
    await tx.productOption.deleteMany({ where: { productId: id, id: { notIn: [...keep] } } });
    await audit(
      {
        actorId: actor.userId,
        action: "product.options",
        entityType: "Product",
        entityId: id,
        after: { locale, options: options.length },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Pickup points ─────────────

const pickupSchema = z.object({
  id: z.string().max(32).optional().default(""),
  name: z.string().trim().min(2, "Every pickup point needs a name").max(200),
  type: z.enum(["hotel", "meeting_point"]),
  destinationId: id32,
  pickupTimeOffsetMin: optInt(-600, 600),
  extraFee: z.preprocess((v) => (v === "" ? null : v), money.nullable()),
});

export async function savePickupPoints(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "product:edit");
  const points = z.array(pickupSchema).max(200).parse(raw);
  const existing = await db.pickupPoint.findMany({
    where: { productId: id },
    include: { _count: { select: { bookings: true } } },
  });
  if (!(await db.product.count({ where: { id, deletedAt: null } })))
    throw new EditError("This product no longer exists.");
  const ids = new Set(points.map((p) => p.id).filter(Boolean));
  const removedUsed = existing.filter((e) => !ids.has(e.id) && e._count.bookings > 0);
  if (removedUsed.length)
    throw new EditError(
      `"${removedUsed[0].name}" is used by bookings and cannot be removed. Rename it instead.`,
    );
  const destinations = [...new Set(points.map((p) => p.destinationId))];
  if ((await db.destination.count({ where: { id: { in: destinations } } })) !== destinations.length)
    throw new EditError("Choose a destination for every pickup point.");
  await db.$transaction(async (tx) => {
    const keep: string[] = [];
    for (const p of points) {
      const data = {
        name: p.name,
        type: p.type,
        destinationId: p.destinationId,
        pickupTimeOffsetMin: p.pickupTimeOffsetMin,
        extraFee: p.extraFee,
      };
      if (p.id && existing.some((e) => e.id === p.id)) {
        await tx.pickupPoint.update({ where: { id: p.id }, data });
        keep.push(p.id);
      } else keep.push((await tx.pickupPoint.create({ data: { productId: id, ...data } })).id);
    }
    await tx.pickupPoint.deleteMany({
      where: { productId: id, id: { notIn: keep }, bookings: { none: {} } },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "product.pickups",
        entityType: "Product",
        entityId: id,
        after: { points: points.length },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Photos ─────────────

const photosSchema = z.object({
  coverId: z.string().max(32).nullable(),
  galleryIds: z.array(id32).max(40),
  videoIds: z.array(id32).max(10).optional(),
});

export async function savePhotos(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "product:edit");
  const input = photosSchema.parse(raw);
  const all = [...new Set([...(input.coverId ? [input.coverId] : []), ...input.galleryIds])];
  if (
    (await db.mediaAsset.count({ where: { id: { in: all }, deletedAt: null, kind: "IMAGE" } })) !== all.length
  )
    throw new EditError("One of the photos no longer exists.");
  const videos = [...new Set(input.videoIds ?? [])];
  if (
    videos.length &&
    (await db.mediaAsset.count({ where: { id: { in: videos }, deletedAt: null, kind: "VIDEO" } })) !==
      videos.length
  )
    throw new EditError("One of the videos no longer exists.");
  if (!(await db.product.count({ where: { id, deletedAt: null } })))
    throw new EditError("This product no longer exists.");
  const gallery = [...new Set(input.galleryIds)].filter((g) => g !== input.coverId);
  await db.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: { coverAssetId: input.coverId } });
    await tx.productMedia.deleteMany({ where: { productId: id } });
    // Videos share the product's media rows and follow the photos (sort order from 1000).
    const rows = [
      ...gallery.map((assetId, sortOrder) => ({ productId: id, assetId, sortOrder })),
      ...videos.map((assetId, i) => ({ productId: id, assetId, sortOrder: 1000 + i })),
    ];
    if (rows.length) await tx.productMedia.createMany({ data: rows });
    await audit(
      {
        actorId: actor.userId,
        action: "product.photos",
        entityType: "Product",
        entityId: id,
        after: { cover: input.coverId, gallery: gallery.length, videos: videos.length },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

// ───────────── Publishing ─────────────

/** What is still missing before a product can go live (empty when it can be published). */
export function publishProblems(p: ProductForEdit): string[] {
  const out: string[] = [];
  if (!Object.values(p.translations).some((t) => t?.status === "PUBLISHED"))
    out.push("Publish the texts in at least one language.");
  if (!p.cover) out.push("Choose a cover photo.");
  if (p.priceTiers.length === 0) out.push("Add a price.");
  if (!p.durationMinutes && !p.durationDays) out.push("Enter the duration.");
  if (p.bookingMode === "INSTANT" && !p.rules.some((r) => r.active))
    out.push(
      "Instant booking needs availability: add an active availability rule, or switch to booking on request.",
    );
  return out;
}

export async function setProductStatus(actor: StaffActor, id: string, status: "PUBLISHED" | "UNPUBLISHED") {
  authorize(actor, "product:publish");
  const p = await getProductForEdit(actor, id);
  if (!p) throw new EditError("This product no longer exists.");
  if (status === "PUBLISHED") {
    const problems = publishProblems(p);
    if (problems.length) throw new EditError(problems.join(" "));
  }
  await db.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: { status, ...(status === "PUBLISHED" && !p.publishedAt ? { publishedAt: new Date() } : {}) },
    });
    await audit(
      {
        actorId: actor.userId,
        action: status === "PUBLISHED" ? "product.publish" : "product.unpublish",
        entityType: "Product",
        entityId: id,
        before: { status: p.status },
        after: { status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
  if (status === "PUBLISHED") await generateDepartures({ productId: id });
}

/** Archives a product. Bookings keep their copy of the product; upcoming active bookings block archiving. */
export async function archiveProduct(actor: StaffActor, id: string) {
  authorize(actor, "product:delete");
  const upcoming = await db.booking.count({
    where: {
      productId: id,
      status: { in: ["PENDING", "AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
      travelDate: { gte: new Date(new Date().toISOString().slice(0, 10)) },
    },
  });
  if (upcoming > 0)
    throw new EditError(`This product has ${upcoming} upcoming booking(s). Cancel or complete them first.`);
  const p = await db.product.findFirst({ where: { id, deletedAt: null }, select: { status: true } });
  if (!p) throw new EditError("This product no longer exists.");
  await db.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: { status: "ARCHIVED", deletedAt: new Date(), isFeatured: false },
    });
    await tx.departure.updateMany({
      where: { productId: id, startsAt: { gt: new Date() }, status: "OPEN" },
      data: { status: "CLOSED" },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "product.archive",
        entityType: "Product",
        entityId: id,
        before: { status: p.status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Drops ids, owner keys and timestamps, and turns nulls into "not set" so rows can be re-created. */
function copyRow<T extends Record<string, unknown>>(row: T, drop: string[] = []) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (["id", "productId", "createdAt", "updatedAt", ...drop].includes(k) || v === null) continue;
    out[k] = v;
  }
  return out;
}

/**
 * Copies a product as a new draft: texts (as drafts, titles marked "copy"), itinerary, prices, extras,
 * pickup points, photos, destinations and categories. Availability, bookings and reviews are not copied.
 */
export async function duplicateProduct(actor: StaffActor, id: string): Promise<{ id: string }> {
  authorize(actor, "product:create");
  const p = await db.product.findFirst({
    where: { id: id32.parse(id), deletedAt: null },
    include: {
      translations: true,
      itinerary: true,
      priceTiers: true,
      options: true,
      pickupPoints: true,
      gallery: true,
      destinations: true,
      categories: true,
    },
  });
  if (!p) throw new EditError("This product no longer exists.");
  let code = `${p.code.slice(0, 26)}-COPY`;
  for (let n = 2; await db.product.findUnique({ where: { code }, select: { id: true } }); n++)
    code = `${p.code.slice(0, 24)}-COPY${n}`;
  const slugs = new Map<string, string>();
  for (const t of p.translations) {
    let slug = `${t.slug.slice(0, 180)}-copy`;
    for (
      let n = 2;
      await db.productTranslation.findFirst({ where: { locale: t.locale, slug }, select: { id: true } });
      n++
    )
      slug = `${t.slug.slice(0, 178)}-copy-${n}`;
    slugs.set(t.locale, slug);
  }
  const created = await db.$transaction(async (tx) => {
    const base = copyRow(p, [
      "code",
      "status",
      "publishedAt",
      "deletedAt",
      "isFeatured",
      "featuredOrder",
      "needsReview",
      "provenance",
      "translations",
      "itinerary",
      "priceTiers",
      "options",
      "pickupPoints",
      "gallery",
      "destinations",
      "categories",
    ]) as Prisma.ProductUncheckedCreateInput;
    const np = await tx.product.create({
      data: {
        ...base,
        code,
        status: "DRAFT",
        translations: {
          create: p.translations.map((t) => ({
            ...(copyRow(t, [
              "reviewedById",
              "reviewedAt",
              "status",
            ]) as Prisma.ProductTranslationCreateWithoutProductInput),
            title: `${t.title.slice(0, 190)} (copy)`,
            slug: slugs.get(t.locale)!,
            status: "DRAFT",
          })),
        },
        itinerary: {
          create: p.itinerary.map((r) => copyRow(r) as Prisma.ItineraryStopCreateWithoutProductInput),
        },
        priceTiers: {
          create: p.priceTiers.map((r) => copyRow(r) as Prisma.PriceTierCreateWithoutProductInput),
        },
        options: {
          create: p.options.map((r) => copyRow(r) as Prisma.ProductOptionCreateWithoutProductInput),
        },
        pickupPoints: {
          create: p.pickupPoints.map(
            (r) => copyRow(r) as Prisma.PickupPointUncheckedCreateWithoutProductInput,
          ),
        },
        gallery: {
          create: p.gallery.map((r) => copyRow(r) as Prisma.ProductMediaUncheckedCreateWithoutProductInput),
        },
        destinations: {
          create: p.destinations.map(
            (r) => copyRow(r) as Prisma.ProductDestinationUncheckedCreateWithoutProductInput,
          ),
        },
        categories: {
          create: p.categories.map(
            (r) => copyRow(r) as Prisma.ProductCategoryUncheckedCreateWithoutProductInput,
          ),
        },
      },
      select: { id: true },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "product.duplicate",
        entityType: "Product",
        entityId: np.id,
        after: { from: p.id, code },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
    return np;
  });
  return created;
}

/** Features or unfeatures a product. Newly featured products go to the end of the featured order. */
export async function setProductFeatured(actor: StaffActor, id: string, featured: boolean) {
  authorize(actor, "product:edit");
  const p = await db.product.findFirst({
    where: { id: id32.parse(id), deletedAt: null },
    select: { isFeatured: true },
  });
  if (!p) throw new EditError("This product no longer exists.");
  if (p.isFeatured === featured) return;
  const last = await db.product.aggregate({ where: { isFeatured: true }, _max: { featuredOrder: true } });
  await db.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: featured
        ? { isFeatured: true, featuredOrder: (last._max.featuredOrder ?? 0) + 1 }
        : { isFeatured: false, featuredOrder: null },
    });
    await audit(
      {
        actorId: actor.userId,
        action: featured ? "product.feature" : "product.unfeature",
        entityType: "Product",
        entityId: id,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Moves a featured product one place earlier or later in the featured order (renumbers 1..n). */
export async function moveFeaturedProduct(actor: StaffActor, id: string, direction: "up" | "down") {
  authorize(actor, "product:edit");
  const list = await db.product.findMany({
    where: { isFeatured: true, deletedAt: null },
    orderBy: [{ featuredOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const i = list.findIndex((p) => p.id === id);
  if (i < 0) throw new EditError("Only featured products can be reordered.");
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j]!, list[i]!];
  await db.$transaction(async (tx) => {
    for (const [n, p] of list.entries())
      await tx.product.update({ where: { id: p.id }, data: { featuredOrder: n + 1 } });
    await audit(
      {
        actorId: actor.userId,
        action: "product.reorder",
        entityType: "Product",
        entityId: id,
        after: { direction },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}
