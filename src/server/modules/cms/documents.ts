import "server-only";
import { mediaUrl } from "@/server/modules/media/urls";
import { z } from "zod";
import { Prisma, type PageTemplate } from "@/generated/prisma/client";
import { locales, type Locale } from "@/i18n/config";
import { richTextFromText, richTextToLines, richTextToPlain } from "@/lib/content/rich-text";
import { isSlug, slugify } from "@/lib/slug";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { clearMediaUsage, setMediaUsage } from "@/server/modules/media/usage";
import { cairoDate, cairoTime, cairoToUtc } from "@/server/modules/booking/time";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Website pages and travel guide articles (Phase 7). Both have texts per language with their own status;
 * a page or article is live only when it is published and the language is published (D-007).
 */

export type DocText = {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  status: string;
  legalReviewed?: boolean;
  focusKeyword?: string;
  canonicalUrl?: string;
  noindex?: boolean;
};
const isLocaleKey = (l: string): l is Locale => (locales as readonly string[]).includes(l);
const s = (max: number) => z.string().trim().max(max).default("");
const textSchema = z.object({
  title: z.string().trim().min(2, "Enter a title").max(200),
  slug: s(200),
  excerpt: s(1000),
  body: s(60000),
  seoTitle: s(160),
  seoDescription: s(320),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  legalReviewed: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()).default(false),
  focusKeyword: s(100),
  canonicalUrl: s(500).refine((v) => !v || /^https:\/\/[^\s]+$/.test(v) || /^\/[^\s]*$/.test(v), "The canonical address must start with https:// or /."),
  noindex: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()).default(false),
});

function slugFor(input: { slug: string; title: string }) {
  const slug = input.slug ? input.slug.toLowerCase() : slugify(input.title);
  if (!isSlug(slug)) throw new EditError("The address may use letters, numbers and hyphens only.");
  return slug;
}
const docText = (t: {
  title: string;
  slug: string;
  excerpt?: string | null;
  body: unknown;
  seoTitle: string | null;
  seoDescription: string | null;
  status: string;
  legalReviewedAt?: Date | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  noindex?: boolean;
}): DocText => ({
  title: t.title,
  slug: t.slug,
  excerpt: t.excerpt ?? "",
  body: richTextToLines(t.body),
  seoTitle: t.seoTitle ?? "",
  seoDescription: t.seoDescription ?? "",
  status: t.status,
  legalReviewed: !!t.legalReviewedAt,
  focusKeyword: t.focusKeyword ?? "",
  canonicalUrl: t.canonicalUrl ?? "",
  noindex: t.noindex ?? false,
});

// ───────────── Pages ─────────────

const PAGE_PATH: Record<string, string> = {
  about: "/about",
  "how-to-pay": "/how-to-pay",
  heritage: "/heritage",
  "the-nile": "/the-nile",
  deserts: "/deserts",
  "red-sea": "/red-sea",
  facts: "/facts",
};
export const pagePath = (key: string) =>
  PAGE_PATH[key] ?? (key.startsWith("legal-") ? `/legal/${key.slice(6)}` : null);

export async function listPages(actor: StaffActor) {
  authorize(actor, "content:view");
  const rows = await db.page.findMany({
    where: { deletedAt: null },
    include: { translations: { select: { locale: true, title: true, status: true, legalReviewedAt: true } } },
    orderBy: [{ template: "asc" }, { key: "asc" }],
  });
  return rows.map((p) => ({
    id: p.id,
    key: p.key,
    template: p.template,
    status: p.status,
    path: pagePath(p.key),
    title: p.translations.find((t) => t.locale === "en")?.title ?? p.key,
    languages: p.translations.filter((t) => t.status === "PUBLISHED").map((t) => t.locale),
    reviewed: p.translations.filter((t) => t.legalReviewedAt).map((t) => t.locale),
  }));
}

/** The page carousel photos, in order, with their addresses (missing or deleted files are left out). */
async function galleryOf(raw: unknown) {
  const ids = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  if (!ids.length) return [];
  const rows = await db.mediaAsset.findMany({
    where: { id: { in: ids }, deletedAt: null },
    select: { id: true, storageKey: true, bucket: true, originalFilename: true },
  });
  return ids.flatMap((id) => {
    const r = rows.find((x) => x.id === id);
    const url = r && mediaUrl(r);
    return r && url ? [{ id, url, name: r.originalFilename }] : [];
  });
}

export async function getPageForEdit(actor: StaffActor, id: string) {
  authorize(actor, "content:view");
  const p = await db.page.findFirst({ where: { id, deletedAt: null }, include: { translations: true } });
  if (!p) return null;
  return {
    id: p.id,
    key: p.key,
    template: p.template,
    status: p.status,
    path: pagePath(p.key),
    heroAssetId: p.heroAssetId ?? "",
    gallery: await galleryOf(p.galleryAssetIds),
    texts: Object.fromEntries(p.translations.map((t) => [t.locale, docText(t)])) as Partial<
      Record<Locale, DocText>
    >,
  };
}

export async function savePageText(actor: StaffActor, id: string, locale: string, raw: unknown) {
  authorize(actor, "content:edit");
  if (!isLocaleKey(locale)) throw new EditError("Unknown language.");
  const input = textSchema.parse(raw);
  const page = await db.page.findFirst({ where: { id, deletedAt: null }, select: { template: true } });
  if (!page) throw new EditError("This page no longer exists.");
  const current = await db.pageTranslation.findUnique({ where: { pageId_locale: { pageId: id, locale } } });
  if (input.status === "PUBLISHED" || current?.status === "PUBLISHED") authorize(actor, "content:publish");
  const body = richTextFromText(input.body);
  if (input.status === "PUBLISHED" && !body)
    throw new EditError("Write the page text before publishing this language.");
  const slug = slugFor(input);
  if (await db.pageTranslation.findFirst({ where: { locale, slug, pageId: { not: id } } }))
    throw new EditError("Another page already uses this address in this language.");
  // A legal review is recorded per language by someone who may publish (FEATURES.md §1).
  const legalReviewedAt =
    page.template === "LEGAL"
      ? input.legalReviewed
        ? (current?.legalReviewedAt ?? new Date())
        : null
      : null;
  const data = {
    title: input.title,
    slug,
    body: body ?? { type: "doc", content: [] },
    seoTitle: input.seoTitle || null,
    seoDescription: input.seoDescription || null,
    status: input.status,
    legalReviewedAt,
  };
  await db.$transaction(async (tx) => {
    await tx.pageTranslation.upsert({
      where: { pageId_locale: { pageId: id, locale } },
      create: { pageId: id, locale, ...data },
      update: data,
    });
    await audit(
      {
        actorId: actor.userId,
        action: "page.translation",
        entityType: "Page",
        entityId: id,
        after: { locale, status: input.status, legalReviewed: !!legalReviewedAt },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

const pageSettingsSchema = z.object({
  heroAssetId: z.string().max(32).default(""),
  galleryAssetIds: z.array(z.string().max(32)).max(30).default([]),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED"]),
});

export async function savePageSettings(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "content:publish");
  const input = pageSettingsSchema.parse(raw);
  const p = await db.page.findFirst({ where: { id, deletedAt: null }, include: { translations: true } });
  if (!p) throw new EditError("This page no longer exists.");
  if (
    input.heroAssetId &&
    !(await db.mediaAsset.count({ where: { id: input.heroAssetId, kind: "IMAGE", deletedAt: null } }))
  )
    throw new EditError("This photo no longer exists.");
  const gallery = [...new Set(input.galleryAssetIds)];
  if (gallery.length && (await db.mediaAsset.count({ where: { id: { in: gallery }, kind: "IMAGE", deletedAt: null } })) !== gallery.length)
    throw new EditError("One of the carousel photos no longer exists.");
  if (input.status === "PUBLISHED" && !p.translations.some((t) => t.status === "PUBLISHED"))
    throw new EditError("Publish the text in at least one language first.");
  await db.$transaction(async (tx) => {
    await tx.page.update({
      where: { id },
      data: { heroAssetId: input.heroAssetId || null, galleryAssetIds: gallery, status: input.status },
    });
    await setMediaUsage(tx, "Page", id, {
      heroAssetId: input.heroAssetId || null,
      ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`gallery${i}`, gallery[i] ?? null])),
    });
    await audit(
      {
        actorId: actor.userId,
        action: "page.settings",
        entityType: "Page",
        entityId: id,
        before: { status: p.status },
        after: { status: input.status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export async function createLegalPage(actor: StaffActor, raw: unknown) {
  authorize(actor, "content:edit");
  const { title } = z.object({ title: z.string().trim().min(2, "Enter a title").max(200) }).parse(raw);
  const slug = slugify(title)
    .replace(/[^a-z0-9-]/g, "")
    .replace(/^-+|-+$/g, "");
  if (!slug) throw new EditError("Use English letters in the title of a new legal page.");
  const key = `legal-${slug}`.slice(0, 64);
  if (await db.page.findUnique({ where: { key } }))
    throw new EditError("A legal page with this name already exists.");
  const page = await db.page.create({
    data: {
      key,
      template: "LEGAL" satisfies PageTemplate,
      translations: {
        create: { locale: "en", title, slug, body: { type: "doc", content: [] }, status: "DRAFT" },
      },
    },
  });
  await audit({
    actorId: actor.userId,
    action: "page.create",
    entityType: "Page",
    entityId: page.id,
    after: { key },
    ipAddress: actor.ipAddress,
  });
  return page.id;
}

// ───────────── Articles ─────────────

export async function listArticles(actor: StaffActor, filter: { status?: string } = {}) {
  authorize(actor, "content:view");
  const rows = await db.article.findMany({
    where: { deletedAt: null, ...(filter.status ? { status: filter.status as "DRAFT" } : {}) },
    include: {
      translations: { select: { locale: true, title: true, status: true } },
      category: { select: { key: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  return rows.map((a) => ({
    id: a.id,
    title: a.translations.find((t) => t.locale === "en")?.title ?? a.translations[0]?.title ?? "(untitled)",
    status: a.status,
    publishAt: a.publishAt,
    publishedAt: a.publishedAt,
    category: a.category.key,
    languages: a.translations.filter((t) => t.status === "PUBLISHED").map((t) => t.locale),
  }));
}

export async function articleFormOptions() {
  const [categories, authors, tags] = await Promise.all([
    db.articleCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    db.author.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.tag.findMany({ orderBy: { key: "asc" } }),
  ]);
  const name = (j: unknown, fallback: string) =>
    (j as Record<string, { name?: string }>)?.en?.name ?? fallback;
  return {
    categories: categories.map((c) => ({ value: c.id, label: name(c.translations, c.key) })),
    authors: authors.map((a) => ({ value: a.id, label: a.name })),
    tags: tags.map((t) => ({ value: t.id, label: name(t.translations, t.key) })),
  };
}

export async function createArticle(actor: StaffActor, raw: unknown = {}) {
  authorize(actor, "content:edit");
  // "New article" opens an empty editor: the article starts as a draft with no texts yet.
  const input = z.object({ categoryId: z.string().max(32).optional() }).parse(raw);
  const category =
    (input.categoryId && (await db.articleCategory.findUnique({ where: { id: input.categoryId }, select: { id: true } }))) ||
    (await db.articleCategory.findFirst({ orderBy: { sortOrder: "asc" }, select: { id: true } }));
  if (!category) throw new EditError("Add a blog category first.");
  const a = await db.article.create({ data: { categoryId: category.id } });
  await audit({
    actorId: actor.userId,
    action: "article.create",
    entityType: "Article",
    entityId: a.id,
    ipAddress: actor.ipAddress,
  });
  return a.id;
}

export async function getArticleForEdit(actor: StaffActor, id: string) {
  authorize(actor, "content:view");
  const a = await db.article.findFirst({
    where: { id, deletedAt: null },
    include: { translations: true, tags: true },
  });
  if (!a) return null;
  return {
    id: a.id,
    status: a.status,
    categoryId: a.categoryId,
    authorId: a.authorId ?? "",
    coverAssetId: a.coverAssetId ?? "",
    ogAssetId: a.ogAssetId ?? "",
    isFeatured: a.isFeatured,
    readingMinutes: a.readingMinutes,
    publishAt: a.publishAt ? `${cairoDate(a.publishAt)}T${cairoTime(a.publishAt)}` : "",
    publishedAt: a.publishedAt,
    tagIds: a.tags.map((t) => t.tagId),
    texts: Object.fromEntries(a.translations.map((t) => [t.locale, docText(t)])) as Partial<
      Record<Locale, DocText>
    >,
  };
}

export async function saveArticleText(actor: StaffActor, id: string, locale: string, raw: unknown) {
  authorize(actor, "content:edit");
  if (!isLocaleKey(locale)) throw new EditError("Unknown language.");
  const input = textSchema.parse(raw);
  if (!(await db.article.count({ where: { id, deletedAt: null } })))
    throw new EditError("This article no longer exists.");
  const current = await db.articleTranslation.findUnique({
    where: { articleId_locale: { articleId: id, locale } },
  });
  if (input.status === "PUBLISHED" || current?.status === "PUBLISHED") authorize(actor, "content:publish");
  const body = richTextFromText(input.body);
  if (input.status === "PUBLISHED" && (!body || !input.excerpt))
    throw new EditError("Write the summary and the article text before publishing this language.");
  const slug = slugFor(input);
  if (await db.articleTranslation.findFirst({ where: { locale, slug, articleId: { not: id } } }))
    throw new EditError("Another article already uses this address in this language.");
  const data = {
    title: input.title,
    slug,
    excerpt: input.excerpt || null,
    body: body ?? { type: "doc", content: [] },
    seoTitle: input.seoTitle || null,
    seoDescription: input.seoDescription || null,
    focusKeyword: input.focusKeyword || null,
    canonicalUrl: input.canonicalUrl || null,
    noindex: input.noindex,
    status: input.status,
  };
  await db.$transaction(async (tx) => {
    await tx.articleTranslation.upsert({
      where: { articleId_locale: { articleId: id, locale } },
      create: { articleId: id, locale, ...data },
      update: data,
    });
    // Reading time follows the English text (about 220 words a minute).
    if (locale === "en" && body) {
      const words = richTextToPlain(body).split(/\s+/).filter(Boolean).length;
      await tx.article.update({
        where: { id },
        data: { readingMinutes: Math.max(1, Math.round(words / 220)) },
      });
    }
    await audit(
      {
        actorId: actor.userId,
        action: "article.translation",
        entityType: "Article",
        entityId: id,
        after: { locale, status: input.status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

const articleSettingsSchema = z.object({
  categoryId: z.string().min(1).max(32),
  authorId: z.string().max(32).default(""),
  coverAssetId: z.string().max(32).default(""),
  ogAssetId: z.string().max(32).default(""),
  isFeatured: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
  tagIds: z.array(z.string().max(32)).max(20).default([]),
});

export async function saveArticleSettings(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "content:edit");
  const input = articleSettingsSchema.parse(raw);
  const a = await db.article.findFirst({ where: { id, deletedAt: null }, select: { status: true } });
  if (!a) throw new EditError("This article no longer exists.");
  if (a.status === "PUBLISHED" || a.status === "SCHEDULED") authorize(actor, "content:publish");
  if (!(await db.articleCategory.count({ where: { id: input.categoryId } })))
    throw new EditError("Choose a category.");
  if (input.authorId && !(await db.author.count({ where: { id: input.authorId } })))
    throw new EditError("This author no longer exists.");
  if (
    input.coverAssetId &&
    !(await db.mediaAsset.count({ where: { id: input.coverAssetId, kind: "IMAGE", deletedAt: null } }))
  )
    throw new EditError("This photo no longer exists.");
  if (input.ogAssetId && !(await db.mediaAsset.count({ where: { id: input.ogAssetId, kind: "IMAGE", deletedAt: null } })))
    throw new EditError("The social sharing photo no longer exists.");
  if (
    input.tagIds.length &&
    (await db.tag.count({ where: { id: { in: input.tagIds } } })) !== new Set(input.tagIds).size
  )
    throw new EditError("A chosen tag no longer exists.");
  await db.$transaction(async (tx) => {
    await tx.article.update({
      where: { id },
      data: {
        categoryId: input.categoryId,
        authorId: input.authorId || null,
        coverAssetId: input.coverAssetId || null,
        ogAssetId: input.ogAssetId || null,
        isFeatured: input.isFeatured,
      },
    });
    await tx.articleTag.deleteMany({ where: { articleId: id } });
    if (input.tagIds.length)
      await tx.articleTag.createMany({
        data: [...new Set(input.tagIds)].map((tagId) => ({ articleId: id, tagId })),
      });
    await setMediaUsage(tx, "Article", id, { coverAssetId: input.coverAssetId || null, ogAssetId: input.ogAssetId || null });
    await audit(
      {
        actorId: actor.userId,
        action: "article.settings",
        entityType: "Article",
        entityId: id,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Publish now, schedule for a later time (Cairo time from the form, stored in UTC), or take offline. */
export async function setArticleStatus(
  actor: StaffActor,
  id: string,
  raw: { action: "publish" | "schedule" | "unpublish"; publishAt?: string },
) {
  authorize(actor, "content:publish");
  const a = await db.article.findFirst({ where: { id, deletedAt: null }, include: { translations: true } });
  if (!a) throw new EditError("This article no longer exists.");
  if (raw.action !== "unpublish") {
    if (!a.translations.some((t) => t.status === "PUBLISHED"))
      throw new EditError("Publish the text in at least one language first.");
    if (!a.coverAssetId) throw new EditError("Choose a cover photo first.");
  }
  let data: Prisma.ArticleUpdateInput;
  if (raw.action === "publish")
    data = { status: "PUBLISHED", publishAt: null, publishedAt: a.publishedAt ?? new Date() };
  else if (raw.action === "unpublish") data = { status: "UNPUBLISHED", publishAt: null };
  else {
    const m = raw.publishAt?.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/);
    const when = m ? cairoToUtc(m[1]!, m[2]!) : null;
    if (!when || Number.isNaN(when.getTime()) || when.getTime() <= Date.now())
      throw new EditError("Choose a date and time in the future.");
    data = { status: "SCHEDULED", publishAt: when };
  }
  await db.article.update({ where: { id }, data });
  await audit({
    actorId: actor.userId,
    action: `article.${raw.action}`,
    entityType: "Article",
    entityId: id,
    before: { status: a.status },
    after: { status: data.status },
    ipAddress: actor.ipAddress,
  });
}

export async function deleteArticle(actor: StaffActor, id: string) {
  authorize(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const r = await tx.article.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date(), status: "ARCHIVED" },
    });
    if (!r.count) throw new EditError("This article no longer exists.");
    await clearMediaUsage(tx, "Article", id);
    await audit(
      {
        actorId: actor.userId,
        action: "article.delete",
        entityType: "Article",
        entityId: id,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Cron: scheduled articles whose time has come go live. Returns how many were published. */
export async function publishScheduledArticles(now = new Date()) {
  const due = await db.article.findMany({
    where: { status: "SCHEDULED", publishAt: { lte: now }, deletedAt: null },
    select: { id: true },
  });
  for (const a of due) {
    await db.article.update({ where: { id: a.id }, data: { status: "PUBLISHED", publishedAt: now } });
    await audit({
      actorId: null,
      action: "article.publish.scheduled",
      entityType: "Article",
      entityId: a.id,
    });
  }
  return due.length;
}
