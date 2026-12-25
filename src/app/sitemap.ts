import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { localeInfo, locales, type Locale } from "@/i18n/config";
import { siteUrl } from "@/lib/seo";
import { getGuideSitemap, getSitemapEntries, getTransfers } from "@/server/modules/public";
import { LEGAL_SLUGS } from "@/server/modules/public/constants";

type Entry = MetadataRoute.Sitemap[number];

/** One entry per language version, each listing all its translations as hreflang alternates. */
function group(paths: Partial<Record<Locale, string>>, lastModified?: Date, image?: string | null): Entry[] {
  const languages = Object.fromEntries(
    Object.entries(paths).map(([l, p]) => [localeInfo[l as Locale].hreflang, siteUrl(p)]),
  );
  // The same default as the hreflang tags in each page's head.
  if (paths.en) languages["x-default"] = siteUrl(paths.en);
  return Object.values(paths).map((p) => ({
    url: siteUrl(p),
    lastModified,
    alternates: { languages },
    ...(image ? { images: [siteUrl(image)] } : {}),
  }));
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
  const [e, allGuides, transfers] = await Promise.all([
    getSitemapEntries(),
    getGuideSitemap(),
    Promise.all(
      locales.map(async (locale) => (await getTransfers(locale)).types.map((x) => ({ group: x.id, locale }))),
    ),
  ]);
  const guides = allGuides.filter((g) => !e.hiddenGuides.includes(`${g.group}:${g.locale}`));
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
    "/leave-a-review",
  ];
  const pageRoute = (key: string, template: string) =>
    template === "LEGAL"
      ? // Cookie preferences is a settings form, not a page to find in search.
        key !== "legal-cookie-preferences" && LEGAL_SLUGS.find((s) => `legal-${s}` === key)
        ? `/legal/${key.slice(6)}`
        : null
      : ["about", "facts", "heritage", "the-nile", "deserts", "red-sea"].includes(key)
        ? `/${key}`
        : null;
  return [
    ...fixed.flatMap((s) => group(all(s))),
    // Only the languages a transfer type is written in.
    ...byGroup(transfers.flat(), (r) => `/${r.locale}/premium-transfers/${r.group}`).flatMap((g) =>
      group(g.paths),
    ),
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
    ).flatMap((g) => group(g.paths, g.rows[0].updatedAt, g.rows[0].image)),
    ...byGroup(guides, (r) => `/${r.locale}/travel-guide/${r.slug}`).flatMap((g) =>
      group(g.paths, g.rows[0].updatedAt),
    ),
    ...byGroup(e.articles, (r) => `/${r.locale}/blog/${r.slug}`).flatMap((g) =>
      group(g.paths, g.rows[0].updatedAt),
    ),
  ];
}
