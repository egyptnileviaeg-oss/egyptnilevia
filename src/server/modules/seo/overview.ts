import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * SEO overview (Phase 10, D-066): published texts that miss a search description or have a title too
 * long for search results, photos without alternative text, and the redirect manager.
 */
type Issue = { kind: string; title: string; locale: string; problem: string; href: string };

const TITLE_MAX = 60;

export async function seoOverview(actor: StaffActor) {
  authorize(actor, "seo:view");
  const published = { status: "PUBLISHED" as const };
  const [products, destinations, articles, guides, pages, images, redirects] = await Promise.all([
    db.productTranslation.findMany({
      where: { ...published, product: { status: "PUBLISHED", deletedAt: null } },
      select: { locale: true, title: true, seoTitle: true, seoDescription: true, productId: true },
    }),
    db.destinationTranslation.findMany({
      where: { ...published, destination: { status: "PUBLISHED", deletedAt: null } },
      select: { locale: true, name: true, seoTitle: true, seoDescription: true, destinationId: true },
    }),
    db.articleTranslation.findMany({
      where: { ...published, article: { status: "PUBLISHED", deletedAt: null } },
      select: { locale: true, title: true, seoTitle: true, seoDescription: true, excerpt: true, articleId: true },
    }),
    db.travelGuideTranslation.findMany({
      where: { ...published, guide: { status: "PUBLISHED" } },
      select: { locale: true, title: true, seoTitle: true, seoDescription: true, excerpt: true, guideId: true },
    }),
    db.pageTranslation.findMany({
      where: { ...published, page: { status: "PUBLISHED", deletedAt: null } },
      select: { locale: true, title: true, seoTitle: true, seoDescription: true, pageId: true },
    }),
    db.mediaAsset.findMany({ where: { kind: "IMAGE", deletedAt: null }, select: { id: true, originalFilename: true, translations: true } }),
    db.redirect.count({ where: { active: true } }),
  ]);
  const issues: Issue[] = [];
  const check = (kind: string, title: string, locale: string, seoTitle: string | null, description: string | null | undefined, href: string) => {
    if (!description) issues.push({ kind, title, locale, problem: "No search description", href });
    if ((seoTitle ?? title).length > TITLE_MAX) issues.push({ kind, title, locale, problem: `Search title longer than ${TITLE_MAX} characters`, href });
  };
  for (const p of products) check("Tour or excursion", p.title, p.locale, p.seoTitle, p.seoDescription, `/dashboard/products/${p.productId}`);
  for (const d of destinations) check("Destination", d.name, d.locale, d.seoTitle, d.seoDescription, `/dashboard/destinations/${d.destinationId}`);
  // Articles and guides fall back to their summary, so only a missing summary too counts.
  for (const a of articles) check("Blog article", a.title, a.locale, a.seoTitle, a.seoDescription ?? a.excerpt, `/dashboard/content/articles/${a.articleId}`);
  for (const g of guides) check("City guide", g.title, g.locale, g.seoTitle, g.seoDescription ?? g.excerpt, `/dashboard/content/guides/${g.guideId}`);
  for (const p of pages) check("Website page", p.title, p.locale, p.seoTitle, p.seoDescription, `/dashboard/content/pages/${p.pageId}`);
  const noAlt = images.filter((m) => {
    const t = (m.translations ?? {}) as Record<string, { alt?: string }>;
    return !t.en?.alt?.trim();
  });
  const checked = products.length + destinations.length + articles.length + guides.length + pages.length;
  return {
    checked,
    issues: issues.sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title)),
    images: images.length,
    imagesWithoutAlt: noAlt.slice(0, 24).map((m) => ({ id: m.id, name: m.originalFilename })),
    imagesWithoutAltCount: noAlt.length,
    redirects,
  };
}

// ───────────── Redirects ─────────────

const path = z
  .string()
  .trim()
  .min(2, "Enter a path such as /old-page")
  .max(500)
  .regex(/^\/[^\s?#]*$/, "Use a path on this website that starts with / (no spaces, ? or #).");
const target = z
  .string()
  .trim()
  .min(1, "Enter where the address should go")
  .max(500)
  .refine((v) => /^\/[^\s]*$/.test(v) || /^https:\/\/[^\s]+$/.test(v), "Use a path starting with / or an https:// address.");

export async function listRedirects(actor: StaffActor) {
  authorize(actor, "seo:view");
  return db.redirect.findMany({ orderBy: { fromPath: "asc" } });
}

export async function saveRedirect(actor: StaffActor, raw: unknown) {
  authorize(actor, "seo:edit");
  const input = z.object({ fromPath: path, toPath: target, statusCode: z.literal(301).default(301) }).parse(raw);
  if (input.fromPath === input.toPath) throw new EditError("An address cannot redirect to itself.");
  if (input.fromPath.startsWith("/dashboard") || input.fromPath.startsWith("/api")) throw new EditError("Dashboard and API addresses cannot be redirected.");
  const r = await db.redirect.upsert({
    where: { fromPath: input.fromPath },
    create: { ...input, active: true },
    update: { toPath: input.toPath, statusCode: input.statusCode, active: true },
  });
  await audit({ actorId: actor.userId, action: "redirect.save", entityType: "Redirect", entityId: r.id, after: input, ipAddress: actor.ipAddress });
}

export async function setRedirect(actor: StaffActor, id: string, op: "enable" | "disable" | "delete") {
  authorize(actor, "seo:edit");
  if (op === "delete") await db.redirect.delete({ where: { id } }).catch(() => undefined);
  else await db.redirect.update({ where: { id }, data: { active: op === "enable" } }).catch(() => undefined);
  await audit({ actorId: actor.userId, action: `redirect.${op}`, entityType: "Redirect", entityId: id, ipAddress: actor.ipAddress });
}
