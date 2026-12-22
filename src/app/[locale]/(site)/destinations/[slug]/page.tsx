import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { DestinationCard, ProductCard } from "@/components/public/Cards";
import { JsonLd } from "@/components/public/JsonLd";
import { MediaFrame } from "@/components/public/Media";
import { money } from "@/components/public/format";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { alternates, joinDescription, siteUrl, socialMeta } from "@/lib/seo";
import { localeInfo } from "@/i18n/config";
import { withSeoOverride } from "@/server/modules/seo/settings";
import { getDestination, getDestinations, getGuideSlugForDestination } from "@/server/modules/public";

type Props = PageProps<"/[locale]/destinations/[slug]">;

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 by the proxy. */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const { slug } = await params;
  const d = await getDestination(locale, decodeURIComponent(slug));
  if (!d) notFound();
  const items = [...d.tours, ...d.excursions];
  // Competitors rank with "{city} excursions" pages; this page is ours, so its title says so (D-073).
  const title = d.seoTitle ?? (items.length > 0 ? interpolate(t.seo.cityTitle, { name: d.name }) : d.name);
  const prices = items.flatMap((p) => (p.fromPrice ? [Number(p.fromPrice)] : []));
  const description =
    d.seoDescription ??
    (items.length > 0
      ? joinDescription([
          interpolate(t.seo.cityDescription, { name: d.name, count: items.length }),
          prices.length > 0
            ? interpolate(t.seo.fromPrice, {
                price: money(String(Math.min(...prices)), items[0].currency, locale),
              })
            : null,
          t.seo.cityClosing,
        ])
      : joinDescription([d.intro]));
  const meta: Metadata = {
    title,
    description,
    alternates: alternates(locale, (l) => (d.slugs[l] ? `/${l}/destinations/${d.slugs[l]}` : null)),
    ...socialMeta({ title, description, url: `/${locale}/destinations/${d.slug}`, image: d.image, siteName: t.meta.siteName, locale: localeInfo[locale].hreflang }),
  };
  return withSeoOverride(meta, "destination", d.id, locale);
}

export default async function DestinationPage({ params }: Props) {
  const { locale, t } = await getMessages();
  if (!(await getDestination(locale, decodeURIComponent((await params).slug)))) notFound();
  return (
    <Suspense fallback={<Skeleton className="h-[60vh] w-full" />}>
      <Destination locale={locale} t={t} params={params} />
    </Suspense>
  );
}

async function Destination({ locale, t, params }: { locale: Locale; t: Messages; params: Props["params"] }) {
  const { slug } = await params;
  const d = await getDestination(locale, decodeURIComponent(slug));
  if (!d) notFound();
  const [all, guideSlug] = await Promise.all([
    getDestinations(locale),
    getGuideSlugForDestination(locale, d.key),
  ]);
  const others = all.filter((x) => x.id !== d.id).slice(0, 4);
  const listed = d.tours.length + d.excursions.length > 0;
  const base = `/${locale}`;
  return (
    <article>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TouristDestination",
          name: d.name,
          description: d.intro ?? undefined,
          url: siteUrl(`${base}/destinations/${d.slug}`),
          ...(d.image ? { image: siteUrl(d.image.url) } : {}),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: t.nav.home, item: siteUrl(base) },
            {
              "@type": "ListItem",
              position: 2,
              name: t.destinations.title,
              item: siteUrl(`${base}/destinations`),
            },
            { "@type": "ListItem", position: 3, name: d.name },
          ],
        }}
      />
      <header className="relative isolate overflow-hidden bg-navy-950 text-ivory-50">
        <MediaFrame image={d.banner} sizes="100vw" priority className="absolute! inset-0 -z-20" />
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-navy-950/45" />
        <div className="container-page flex min-h-[50vh] flex-col justify-end pt-28 pb-10 lg:min-h-[60vh] lg:pt-32 lg:pb-16">
          <h1 className="font-display text-[clamp(2.1rem,5vw,4.75rem)] leading-[1.03]">
            {d.name}
            {listed && (
              <span className="mt-2 block text-[0.42em] leading-tight font-normal">
                {t.seo.citySubheading}
              </span>
            )}
          </h1>
          {d.intro && (
            <p className="mt-4 line-clamp-2 max-w-2xl text-base leading-relaxed text-ivory-50/90 lg:mt-5 lg:text-lg">
              {d.intro}
            </p>
          )}
        </div>
      </header>

      <div className="container-page grid gap-12 py-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:py-20">
        <div>
          <RichText doc={d.body} />
          {guideSlug && (
            <Link
              href={`${base}/travel-guide/${guideSlug}`}
              className="mt-6 inline-block font-medium text-teal-700 underline underline-offset-4"
            >
              {interpolate(t.seo.cityGuideLink, { name: d.name })}
            </Link>
          )}
        </div>
        <aside className="space-y-8">
          {d.bestTimeToVisit && (
            <section className="border-s-2 border-gold-500 ps-5">
              <h2 className="eyebrow text-gold-700">{t.destinations.bestTime}</h2>
              <p className="mt-3 text-charcoal-900">{d.bestTimeToVisit}</p>
            </section>
          )}
          {d.highlights.length > 0 && (
            <section>
              <h2 className="eyebrow text-gold-700">{t.destinations.highlights}</h2>
              <ul className="mt-4 space-y-4">
                {d.highlights.map((h) => (
                  <li key={h.id}>
                    <p className="font-medium text-navy-900">{h.title}</p>
                    {h.text && <p className="text-sm text-grey-700">{h.text}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {[
        { id: "tours", list: d.tours, title: interpolate(t.destinations.toursHere, { name: d.name }) },
        {
          id: "excursions",
          list: d.excursions,
          title: interpolate(t.destinations.excursionsHere, { name: d.name }),
        },
      ]
        .filter((g) => g.list.length > 0)
        .map((g) => (
          <section key={g.title} id={g.id} className="container-page scroll-mt-28 pb-16">
            <h2 className="text-display-md text-navy-900">{g.title}</h2>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {g.list.map((p) => (
                <li key={p.id}>
                  <ProductCard p={p} locale={locale} t={t} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      {d.tours.length === 0 && d.excursions.length === 0 && (
        <section className="container-page pb-16">
          <div className="flex flex-col items-start gap-5 border border-grey-200 bg-ivory-50 p-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-2xl text-grey-700">
              {interpolate(t.destinations.nothingYet, { name: d.name })}
            </p>
            <ButtonLink href={`${base}/tailor-made-tours`}>{t.catalog.planWithUs}</ButtonLink>
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="bg-ivory-50 py-16">
          <div className="container-page">
            <h2 className="text-display-md text-navy-900">{t.destinations.other}</h2>
            <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {others.map((o) => (
                <li key={o.id}>
                  <DestinationCard d={o} locale={locale} t={t} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </article>
  );
}
