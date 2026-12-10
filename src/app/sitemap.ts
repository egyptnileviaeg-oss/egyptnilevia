import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { localeInfo, locales, type Locale } from "@/i18n/config";
import { siteUrl } from "@/lib/seo";
import { getGuideSitemap, getSitemapEntries } from "@/server/modules/public";
import { LEGAL_SLUGS } from "@/server/modules/public/constants";

type Entry = MetadataRoute.Sitemap[number];

/** One entry per language version, each listing all its translations as hreflang alternates. */
function group(paths: Partial<Record<Locale, string>>, lastModified?: Date): Entry[] {
  const languages = Object.fromEntries(
    Object.entries(paths).map(([l, p]) => [localeInfo[l as Locale].hreflang, siteUrl(p)]),
  );
  return Object.values(paths).map((p) => ({ url: siteUrl(p), lastModified, alternates: { languages } }));
}

const all = (suffix: string) => Object.fromEntries(locales.map((l) => [l, `/${l}${suffix}`]));

function byGroup<T extends { group: string; locale: Locale }>(rows: T[], path: (r: T) => string) {
  const map = new Map<string, { paths: Partial<Record<Locale, string>>; rows: T[] }>();
  for (const r of rows) {
    const g = map.get(r.group) ?? { paths: {}, rows: [] };
    g.paths[r.locale] = path(r);
    g.rows.push(r);
    map.set(r.group, g);
  }
  return [...map.values()];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [e, guides] = await Promise.all([getSitemapEntries(), getGuideSitemap()]);
  const fixed = [
    "",
    "/tours",
    "/nile-cruises",
    "/excursions",
    "/destinations",
    "/tailor-made-tours",
    "/travel-guide",
    "/blog",
    "/tour-calendar",
    "/premium-transfers",
    "/contact",
    "/faq",
    "/how-to-pay",
    "/track-booking",
    "/leave-a-review",
  ];
  const pageRoute = (key: string, template: string) =>
    template === "LEGAL"
      ? LEGAL_SLUGS.find((s) => `legal-${s}` === key)
        ? `/legal/${key.slice(6)}`
        : null
      : ["about", "facts", "heritage", "the-nile", "deserts", "red-sea"].includes(key)
        ? `/${key}`
        : null;
  return [
    ...fixed.flatMap((s) => group(all(s))),
    ...e.pages.flatMap((p) => {
      const route = pageRoute(p.key, p.template);
      if (!route || p.locales.length === 0) return [];
      return group(Object.fromEntries(p.locales.map((l) => [l, `/${l}${route}`])), p.updatedAt);
    }),
    ...byGroup(e.destinations, (r) => `/${r.locale}/destinations/${r.slug}`).flatMap((g) =>
      group(g.paths, g.rows[0].updatedAt),
    ),
    ...byGroup(
      e.products,
      (r) => `/${r.locale}/${r.type === "TOUR" ? "tours" : "excursions"}/${r.slug}`,
    ).flatMap((g) => group(g.paths, g.rows[0].updatedAt)),
    ...byGroup(guides, (r) => `/${r.locale}/travel-guide/${r.slug}`).flatMap((g) =>
      group(g.paths, g.rows[0].updatedAt),
    ),
    ...byGroup(e.articles, (r) => `/${r.locale}/blog/${r.slug}`).flatMap((g) =>
      group(g.paths, g.rows[0].updatedAt),
    ),
  ];
}
