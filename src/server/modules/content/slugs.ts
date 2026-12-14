import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { locales } from "@/i18n/config";
import { isSlug, slugify } from "@/lib/slug";
import { db } from "@/server/db";
import { EditError } from "@/server/modules/catalog-admin/errors";

/**
 * Web addresses (slugs) of every content type with a title (D-070): availability checks for the dashboard,
 * unique alternatives ("-2", "-3"…) and 301 redirects when a published address changes.
 */
export const SLUG_KINDS = ["product", "article", "page", "guide", "destination"] as const;
export type SlugKind = (typeof SLUG_KINDS)[number];
type Client = Prisma.TransactionClient | typeof db;

/** Whether another item of this kind already uses the slug in this language. */
export async function slugTaken(kind: SlugKind, locale: string, slug: string, exceptId: string | null, c: Client = db) {
  const not = exceptId ? { not: exceptId } : undefined;
  const where = { locale, slug };
  const n =
    kind === "product"
      ? await c.productTranslation.count({ where: { ...where, productId: not } })
      : kind === "article"
        ? await c.articleTranslation.count({ where: { ...where, articleId: not } })
        : kind === "page"
          ? await c.pageTranslation.count({ where: { ...where, pageId: not } })
          : kind === "guide"
            ? await c.travelGuideTranslation.count({ where: { ...where, guideId: not } })
            : await c.destinationTranslation.count({ where: { ...where, destinationId: not } });
  return n > 0;
}

/** The wanted slug, or the first free "wanted-2", "wanted-3"… */
export async function uniqueSlug(
  kind: SlugKind,
  locale: string,
  wanted: string,
  exceptId: string | null,
  c: Client = db,
): Promise<string> {
  const base = (wanted || kind).slice(0, 150).replace(/-+$/, "");
  let slug = base;
  for (let i = 2; await slugTaken(kind, locale, slug, exceptId, c); i++) slug = `${base}-${i}`;
  return slug;
}

/**
 * The slug to save: an address typed by the editor is kept as typed (and refused with a free alternative when
 * another item uses it); an empty field is built from the title and made unique automatically.
 */
export async function resolveSlug(
  kind: SlugKind,
  locale: string,
  input: { slug: string; title: string },
  exceptId: string | null,
  c: Client = db,
): Promise<string> {
  const typed = input.slug.trim().toLowerCase();
  if (!typed) return uniqueSlug(kind, locale, slugify(input.title), exceptId, c);
  if (!isSlug(typed)) throw new EditError("The address may use lower-case letters, numbers and hyphens only.");
  if (await slugTaken(kind, locale, typed, exceptId, c))
    throw new EditError(
      `This address is already used in this language. A free one is "${await uniqueSlug(kind, locale, typed, exceptId, c)}".`,
    );
  return typed;
}

/** Live address of a detail page, or null when the kind has no slug-based address (CMS pages by key). */
export function publicPath(kind: SlugKind, locale: string, slug: string, extra?: { type?: string; template?: string }) {
  if (kind === "product") return `/${locale}/${extra?.type === "EXCURSION" ? "excursions" : "tours"}/${slug}`;
  if (kind === "article") return `/${locale}/blog/${slug}`;
  if (kind === "guide") return `/${locale}/travel-guide/${slug}`;
  if (kind === "destination") return `/${locale}/destinations/${slug}`;
  return extra?.template === "LEGAL" ? `/${locale}/legal/${slug}` : null;
}

/** Keeps an old published address working: 301 to the new one, with older redirects re-pointed (no chains). */
export async function recordMove(tx: Prisma.TransactionClient, fromPath: string | null, toPath: string | null) {
  if (!fromPath || !toPath || fromPath === toPath) return;
  await tx.redirect.upsert({
    where: { fromPath },
    create: { fromPath, toPath, statusCode: 301 },
    update: { toPath, active: true },
  });
  await tx.redirect.updateMany({ where: { toPath: fromPath }, data: { toPath } });
  await tx.redirect.deleteMany({ where: { fromPath: toPath } });
}

/** Dashboard check while typing: is the address free, and if not, which one is. */
export async function slugAvailability(kind: string, locale: string, slug: string, exceptId: string | null) {
  if (!(SLUG_KINDS as readonly string[]).includes(kind) || !(locales as readonly string[]).includes(locale))
    throw new EditError("Unknown content type or language.");
  const s = slug.trim().toLowerCase();
  if (!s) return { valid: false, available: false, suggestion: "" };
  if (!isSlug(s)) return { valid: false, available: false, suggestion: slugify(s) };
  const k = kind as SlugKind;
  const taken = await slugTaken(k, locale, s, exceptId);
  return { valid: true, available: !taken, suggestion: taken ? await uniqueSlug(k, locale, s, exceptId) : s };
}
