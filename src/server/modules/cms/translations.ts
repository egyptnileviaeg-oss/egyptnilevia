import "server-only";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Translation manager (Phase 8): how complete each language is, and which items are missing or still
 * drafts, with a link to the right editor. A language counts as done only when its text is published
 * (D-007); drafts and missing texts are never shown on the website as if they were complete.
 */

export type LangState = "published" | "draft" | "missing";
export type TranslationRow = {
  type: TranslationType;
  id: string;
  name: string;
  states: Record<Locale, LangState>;
  edit: (l: Locale) => string;
};
export type TranslationType =
  | "product"
  | "destination"
  | "category"
  | "page"
  | "article"
  | "faq"
  | "homepage"
  | "menu"
  | "articleCategory"
  | "reel"
  | "image";

export const TYPE_LABEL: Record<TranslationType, string> = {
  product: "Tours & excursions",
  destination: "Destinations",
  category: "Categories",
  page: "Website pages",
  article: "Travel guide articles",
  faq: "FAQs",
  homepage: "Homepage sections",
  menu: "Menu links",
  articleCategory: "Travel guide categories",
  reel: "Reels",
  image: "Photo descriptions (photos in use)",
};

const fromRows = (rows: { locale: string; status: string }[]) =>
  Object.fromEntries(
    locales.map((l) => {
      const r = rows.find((x) => x.locale === l);
      return [l, !r ? "missing" : r.status === "PUBLISHED" ? "published" : "draft"];
    }),
  ) as Record<Locale, LangState>;

/** JSON translations: an entry is published when it has no status or status PUBLISHED. */
const fromJson = (value: unknown, needed: string) =>
  Object.fromEntries(
    locales.map((l) => {
      const e = (value as Record<string, Record<string, unknown>> | null)?.[l];
      if (!e || !e[needed]) return [l, "missing"];
      return [l, e.status === undefined || e.status === "PUBLISHED" ? "published" : "draft"];
    }),
  ) as Record<Locale, LangState>;

const q = (l: Locale) => (l === "en" ? "" : `lang=${l}`);

async function collect(): Promise<TranslationRow[]> {
  const [
    products,
    destinations,
    categories,
    pages,
    articles,
    faqs,
    sections,
    menu,
    articleCats,
    reels,
    images,
  ] = await Promise.all([
    db.product.findMany({
      where: { deletedAt: null },
      select: { id: true, code: true, translations: { select: { locale: true, status: true, title: true } } },
    }),
    db.destination.findMany({
      where: { deletedAt: null },
      select: { id: true, key: true, translations: { select: { locale: true, status: true, name: true } } },
    }),
    db.category.findMany({
      select: { id: true, key: true, translations: { select: { locale: true, status: true } } },
    }),
    db.page.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        key: true,
        template: true,
        translations: { select: { locale: true, status: true, title: true, legalReviewedAt: true } },
      },
    }),
    db.article.findMany({
      where: { deletedAt: null },
      select: { id: true, translations: { select: { locale: true, status: true, title: true } } },
    }),
    db.faq.findMany({ select: { id: true, translations: true } }),
    db.homepageSection.findMany({
      where: { enabled: true },
      select: { id: true, type: true, translations: true },
    }),
    db.navigationItem.findMany({
      where: { visible: true },
      select: { id: true, target: true, translations: true },
    }),
    db.articleCategory.findMany({ select: { id: true, key: true, translations: true } }),
    db.reel.findMany({ where: { status: "PUBLISHED" }, select: { id: true, translations: true } }),
    db.mediaAsset.findMany({
      where: {
        kind: "IMAGE",
        deletedAt: null,
        OR: [
          { productCovers: { some: {} } },
          { productGallery: { some: {} } },
          { destinationHeros: { some: {} } },
          { usages: { some: {} } },
        ],
      },
      select: { id: true, originalFilename: true, translations: true },
    }),
  ]);
  const en = <T extends { locale: string }>(rows: T[]) => rows.find((r) => r.locale === "en");
  return [
    ...products.map((p) => ({
      type: "product" as const,
      id: p.id,
      name: `${p.code} ${en(p.translations)?.title ?? ""}`.trim(),
      states: fromRows(p.translations),
      edit: (l: Locale) => `/dashboard/products/${p.id}?tab=texts${l === "en" ? "" : `&lang=${l}`}`,
    })),
    ...destinations.map((d) => ({
      type: "destination" as const,
      id: d.id,
      name: en(d.translations)?.name ?? d.key,
      states: fromRows(d.translations),
      edit: (l: Locale) => `/dashboard/destinations/${d.id}${q(l) ? `?${q(l)}` : ""}`,
    })),
    ...categories.map((c) => ({
      type: "category" as const,
      id: c.id,
      name: c.key,
      states: fromRows(c.translations),
      edit: () => "/dashboard/categories",
    })),
    ...pages.map((p) => ({
      type: "page" as const,
      id: p.id,
      name: en(p.translations)?.title ?? p.key,
      // A legal text is not complete until its legal review is recorded.
      states: fromRows(
        p.translations.map((t) => ({
          locale: t.locale,
          status: p.template === "LEGAL" && !t.legalReviewedAt ? "DRAFT" : t.status,
        })),
      ),
      edit: (l: Locale) => `/dashboard/content/pages/${p.id}${q(l) ? `?${q(l)}` : ""}`,
    })),
    ...articles.map((a) => ({
      type: "article" as const,
      id: a.id,
      name: en(a.translations)?.title ?? a.translations[0]?.title ?? a.id,
      states: fromRows(a.translations),
      edit: (l: Locale) => `/dashboard/content/articles/${a.id}${q(l) ? `?${q(l)}` : ""}`,
    })),
    ...faqs.map((f) => ({
      type: "faq" as const,
      id: f.id,
      name: String((f.translations as Record<string, { q?: string }>)?.en?.q ?? "FAQ"),
      states: fromJson(f.translations, "q"),
      edit: () => "/dashboard/content/faqs",
    })),
    ...sections
      .filter((s) => s.type !== "newsletter")
      .map((s) => ({
        type: "homepage" as const,
        id: s.id,
        name: s.type.replace(/_/g, " "),
        states: fromJson(s.translations, "title"),
        edit: () => "/dashboard/content/homepage",
      })),
    ...menu.map((m) => ({
      type: "menu" as const,
      id: m.id,
      name: String((m.translations as Record<string, { label?: string }>)?.en?.label ?? m.target),
      states: fromJson(m.translations, "label"),
      edit: () => "/dashboard/content/navigation",
    })),
    ...articleCats.map((c) => ({
      type: "articleCategory" as const,
      id: c.id,
      name: c.key,
      states: fromJson(c.translations, "name"),
      edit: () => "/dashboard/content/article-categories",
    })),
    ...reels.map((r) => ({
      type: "reel" as const,
      id: r.id,
      name: String((r.translations as Record<string, { title?: string }>)?.en?.title ?? "Reel"),
      states: fromJson(r.translations, "title"),
      edit: () => "/dashboard/content/reels",
    })),
    ...images.map((i) => ({
      type: "image" as const,
      id: i.id,
      name: i.originalFilename,
      states: fromJson(i.translations, "alt"),
      edit: () => "/dashboard/media",
    })),
  ];
}

export async function translationOverview(
  actor: StaffActor,
  filter: { type?: string; locale?: string; state?: string } = {},
) {
  authorize(actor, "translation:view");
  const rows = await collect();
  const types = Object.keys(TYPE_LABEL) as TranslationType[];
  const summary = types
    .map((type) => {
      const of = rows.filter((r) => r.type === type);
      return {
        type,
        label: TYPE_LABEL[type],
        total: of.length,
        published: Object.fromEntries(
          locales.map((l) => [l, of.filter((r) => r.states[l] === "published").length]),
        ) as Record<Locale, number>,
      };
    })
    .filter((s) => s.total > 0);
  const totals = Object.fromEntries(
    locales.map((l) => {
      const done = rows.filter((r) => r.states[l] === "published").length;
      return [l, rows.length ? Math.round((done / rows.length) * 100) : 100];
    }),
  ) as Record<Locale, number>;
  const locale = (locales as readonly string[]).includes(filter.locale ?? "")
    ? (filter.locale as Locale)
    : null;
  const state = filter.state === "draft" || filter.state === "missing" ? filter.state : null;
  const todo = rows
    .filter((r) => !filter.type || r.type === filter.type)
    .flatMap((r) =>
      (locale ? [locale] : locales)
        .filter((l) => r.states[l] !== "published" && (!state || r.states[l] === state))
        .map((l) => ({
          type: r.type,
          typeLabel: TYPE_LABEL[r.type],
          id: r.id,
          name: r.name,
          locale: l,
          state: r.states[l],
          href: r.edit(l),
        })),
    )
    .slice(0, 300);
  return { summary, totals, todo, total: rows.length };
}

// ───────────── Content quality (Phase 7 report) ─────────────

export async function contentQuality(actor: StaffActor) {
  authorize(actor, "content:view");
  const [noCover, noSeo, noArticleCover, noAlt] = await Promise.all([
    db.product.findMany({
      where: { deletedAt: null, status: "PUBLISHED", coverAssetId: null },
      select: { id: true, code: true },
    }),
    db.productTranslation.findMany({
      where: { status: "PUBLISHED", seoDescription: null, product: { deletedAt: null, status: "PUBLISHED" } },
      select: { productId: true, locale: true, title: true },
      take: 100,
    }),
    db.article.findMany({
      where: { deletedAt: null, status: { in: ["PUBLISHED", "SCHEDULED"] }, coverAssetId: null },
      select: { id: true },
    }),
    db.mediaAsset.findMany({
      where: {
        kind: "IMAGE",
        deletedAt: null,
        OR: [
          { productCovers: { some: {} } },
          { productGallery: { some: {} } },
          { destinationHeros: { some: {} } },
          { usages: { some: {} } },
        ],
      },
      select: { id: true, originalFilename: true, translations: true },
    }),
  ]);
  const issues: { text: string; href: string }[] = [
    ...noCover.map((p) => ({
      text: `${p.code} is published without a cover photo.`,
      href: `/dashboard/products/${p.id}?tab=photos`,
    })),
    ...noArticleCover.map((a) => ({
      text: "A published article has no cover photo.",
      href: `/dashboard/content/articles/${a.id}`,
    })),
    ...noAlt
      .filter((i) => !(i.translations as Record<string, { alt?: string }>)?.en?.alt)
      .map((i) => ({
        text: `Photo ${i.originalFilename} is on the website without an English description.`,
        href: "/dashboard/media",
      })),
    ...noSeo.map((t) => ({
      text: `${t.title} (${t.locale.toUpperCase()}) has no search engine description; the summary is used instead.`,
      href: `/dashboard/products/${t.productId}?tab=texts${t.locale === "en" ? "" : `&lang=${t.locale}`}`,
    })),
  ];
  return issues;
}
