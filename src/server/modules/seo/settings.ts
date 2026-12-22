import "server-only";
import type { Metadata } from "next";
import { cache } from "react";
import { z } from "zod";
import { locales, type Locale } from "@/i18n/config";
import { fitTitle, siteUrl } from "@/lib/seo";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Search settings per page and language (D-071), kept in `seo_override` so the content editors stay as they are.
 * Anything left empty falls back to the page's own texts.
 */
export const SEO_ENTITIES = ["product", "destination", "article", "guide"] as const;
export type SeoEntity = (typeof SEO_ENTITIES)[number];

export const seoEntityLabel: Record<SeoEntity, string> = {
  product: "Tour, excursion or cruise",
  destination: "Destination",
  article: "Blog article",
  guide: "City guide",
};

export const getSeoOverride = cache(async (entityType: SeoEntity, entityId: string, locale: Locale) =>
  db.seoOverride.findUnique({ where: { entityType_entityId_locale: { entityType, entityId, locale } } }).catch(() => null),
);

/** Lays the saved settings over a page's metadata. */
export async function withSeoOverride(meta: Metadata, entityType: SeoEntity, entityId: string, locale: Locale): Promise<Metadata> {
  const o = await getSeoOverride(entityType, entityId, locale);
  const siteName = meta.openGraph?.siteName ?? "Egypt Nilevia";
  const own = meta.title as string | undefined;
  if (!o) return own ? { ...meta, title: fitTitle(own, siteName) } : meta;
  const title = o.title ?? own;
  const description = o.description ?? meta.description ?? undefined;
  return {
    ...meta,
    title: title && fitTitle(title, siteName),
    description,
    ...(o.canonicalUrl
      ? { alternates: { ...meta.alternates, canonical: o.canonicalUrl.startsWith("/") ? siteUrl(o.canonicalUrl) : o.canonicalUrl } }
      : {}),
    ...(o.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: { ...meta.openGraph, title: o.ogTitle ?? title, description: o.ogDescription ?? description },
    twitter: { ...meta.twitter, title: o.ogTitle ?? title, description: o.ogDescription ?? description },
  };
}

async function entityTitles(entityType: SeoEntity, id: string) {
  const sel = { where: { locale: { in: [...locales] } } };
  switch (entityType) {
    case "product": {
      const p = await db.product.findUnique({ where: { id }, select: { translations: { ...sel, select: { locale: true, title: true, seoTitle: true, seoDescription: true } } } });
      return p?.translations.map((t) => ({ locale: t.locale, name: t.title, seoTitle: t.seoTitle, seoDescription: t.seoDescription }));
    }
    case "destination": {
      const d = await db.destination.findUnique({ where: { id }, select: { translations: { ...sel, select: { locale: true, name: true, seoTitle: true, seoDescription: true } } } });
      return d?.translations.map((t) => ({ locale: t.locale, name: t.name, seoTitle: t.seoTitle, seoDescription: t.seoDescription }));
    }
    case "article": {
      const a = await db.article.findUnique({ where: { id }, select: { translations: { ...sel, select: { locale: true, title: true, seoTitle: true, seoDescription: true } } } });
      return a?.translations.map((t) => ({ locale: t.locale, name: t.title, seoTitle: t.seoTitle, seoDescription: t.seoDescription }));
    }
    case "guide": {
      const g = await db.travelGuide.findUnique({ where: { id }, select: { translations: { ...sel, select: { locale: true, title: true, seoTitle: true, seoDescription: true } } } });
      return g?.translations.map((t) => ({ locale: t.locale, name: t.title, seoTitle: t.seoTitle, seoDescription: t.seoDescription }));
    }
  }
}

export async function loadSeoSettings(actor: StaffActor, entityType: SeoEntity, entityId: string) {
  authorize(actor, "seo:view");
  const [texts, overrides] = await Promise.all([
    entityTitles(entityType, entityId),
    db.seoOverride.findMany({ where: { entityType, entityId } }),
  ]);
  if (!texts?.length) return null;
  return {
    name: (texts.find((t) => t.locale === "en") ?? texts[0]).name,
    languages: texts.map((t) => ({ ...t, override: overrides.find((o) => o.locale === t.locale) ?? null })),
  };
}

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters.`)
    .transform((v) => v || null)
    .nullable()
    .default(null);

const input = z.object({
  entityType: z.enum(SEO_ENTITIES),
  entityId: z.string().min(1).max(32),
  locale: z.enum(locales),
  title: opt(160),
  description: opt(320),
  focusKeyword: opt(120),
  secondaryKeywords: opt(500),
  ogTitle: opt(160),
  ogDescription: opt(320),
  canonicalUrl: opt(500).refine((v) => !v || /^\/[^\s]*$/.test(v) || /^https:\/\/[^\s]+$/.test(v), "Use a path starting with / or an https:// address."),
  noindex: z.boolean().default(false),
});

export async function saveSeoSettings(actor: StaffActor, raw: unknown) {
  authorize(actor, "seo:edit");
  const v = input.parse(raw);
  const texts = await entityTitles(v.entityType, v.entityId);
  if (!texts?.some((t) => t.locale === v.locale)) throw new EditError("This page has no text in that language yet.");
  const { entityType, entityId, locale, ...data } = v;
  const empty = Object.values(data).every((x) => x === null || x === false);
  const where = { entityType_entityId_locale: { entityType, entityId, locale } };
  if (empty) await db.seoOverride.delete({ where }).catch(() => undefined);
  else await db.seoOverride.upsert({ where, create: { entityType, entityId, locale, ...data }, update: data });
  await audit({ actorId: actor.userId, action: "seo.settings.save", entityType: "SeoOverride", entityId: `${entityType}:${entityId}:${locale}`, after: data, ipAddress: actor.ipAddress });
}
