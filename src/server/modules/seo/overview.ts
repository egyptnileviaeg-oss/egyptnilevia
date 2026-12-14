import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import type { SeoEntity } from "./settings";

/**
 * SEO overview (Phase 10, D-066): published texts that miss a search description or have a title too
 * long for search results, photos without alternative text, and the redirect manager.
 */
type Issue = { kind: string; title: string; locale: string; problem: string; href: string };

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;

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
  // Duplicate titles and descriptions in one language, and target phrases missing from the title (D-071).
  const kindOf: Record<string, SeoEntity> = { "Tour or excursion": "product", Destination: "destination", "Blog article": "article", "City guide": "guide" };
  const all = [
    ...products.map((p) => ({ kind: "Tour or excursion", id: p.productId, locale: p.locale, title: p.seoTitle ?? p.title, name: p.title, description: p.seoDescription, href: `/dashboard/products/${p.productId}` })),
    ...destinations.map((d) => ({ kind: "Destination", id: d.destinationId, locale: d.locale, title: d.seoTitle ?? d.name, name: d.name, description: d.seoDescription, href: `/dashboard/destinations/${d.destinationId}` })),
    ...articles.map((a) => ({ kind: "Blog article", id: a.articleId, locale: a.locale, title: a.seoTitle ?? a.title, name: a.title, description: a.seoDescription ?? a.excerpt, href: `/dashboard/content/articles/${a.articleId}` })),
    ...guides.map((g) => ({ kind: "City guide", id: g.guideId, locale: g.locale, title: g.seoTitle ?? g.title, name: g.title, description: g.seoDescription ?? g.excerpt, href: `/dashboard/content/guides/${g.guideId}` })),
    ...pages.map((p) => ({ kind: "Website page", id: p.pageId, locale: p.locale, title: p.seoTitle ?? p.title, name: p.title, description: p.seoDescription, href: `/dashboard/content/pages/${p.pageId}` })),
  ];
  const overrides = await db.seoOverride.findMany({ select: { entityType: true, entityId: true, locale: true, title: true, description: true, focusKeyword: true } });
  const ov = new Map(overrides.map((o) => [`${o.entityType}:${o.entityId}:${o.locale}`, o]));
  const seen = new Map<string, number>();
  const effective = all.map((x) => {
    const o = kindOf[x.kind] ? ov.get(`${kindOf[x.kind]}:${x.id}:${x.locale}`) : undefined;
    return { ...x, title: o?.title ?? x.title, description: o?.description ?? x.description, focus: o?.focusKeyword ?? null };
  });
  for (const x of effective) {
    for (const k of [`t:${x.locale}:${x.title.trim().toLowerCase()}`, x.description ? `d:${x.locale}:${x.description.trim().toLowerCase()}` : ""])
      if (k) seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  for (const x of effective) {
    if ((seen.get(`t:${x.locale}:${x.title.trim().toLowerCase()}`) ?? 0) > 1) issues.push({ kind: x.kind, title: x.name, locale: x.locale, problem: "Search title used by another page", href: x.href });
    if (x.description && (seen.get(`d:${x.locale}:${x.description.trim().toLowerCase()}`) ?? 0) > 1) issues.push({ kind: x.kind, title: x.name, locale: x.locale, problem: "Search description used by another page", href: x.href });
    if (x.description && x.description.length > DESCRIPTION_MAX) issues.push({ kind: x.kind, title: x.name, locale: x.locale, problem: `Search description longer than ${DESCRIPTION_MAX} characters`, href: x.href });
    if (x.focus && !x.title.toLowerCase().includes(x.focus.toLowerCase())) issues.push({ kind: x.kind, title: x.name, locale: x.locale, problem: "Target phrase not in the search title", href: x.href });
  }
  const items = new Map<string, { entityType: SeoEntity; id: string; name: string; kind: string; languages: number }>();
  for (const x of effective) {
    const type = kindOf[x.kind];
    if (!type) continue;
    const key = `${type}:${x.id}`;
    const cur = items.get(key);
    if (!cur) items.set(key, { entityType: type, id: x.id, name: x.name, kind: x.kind, languages: 1 });
    else {
      cur.languages++;
      if (x.locale === "en") cur.name = x.name;
    }
  }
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
    items: [...items.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)),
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
