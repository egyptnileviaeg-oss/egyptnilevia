import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { DestinationCard, ProductCard } from "@/components/public/Cards";
import { JsonLd } from "@/components/public/JsonLd";
import { MediaFrame } from "@/components/public/Media";
import { Breadcrumbs } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { alternates, siteUrl } from "@/lib/seo";
import { getDestination, getDestinations } from "@/server/modules/public";

type Props = PageProps<"/[locale]/destinations/[slug]">;

/**
 * Blocking route (D-035): the record is looked up before anything streams, so an unknown or
 * unpublished slug answers with a real 404 status instead of a 200 with a noindex tag.
 */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await getMessages();
  const { slug } = await params;
  const d = await getDestination(locale, decodeURIComponent(slug));
  if (!d) notFound();
  return {
    title: d.seoTitle ?? d.name,
    description: d.seoDescription ?? d.intro ?? undefined,
    alternates: alternates(locale, (l) => (d.slugs[l] ? `/${l}/destinations/${d.slugs[l]}` : null)),
    openGraph: d.image ? { images: [{ url: d.image.url, alt: d.image.alt }] } : undefined,
  };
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
  const others = (await getDestinations(locale)).filter((x) => x.id !== d.id).slice(0, 4);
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
          ...(d.image ? { image: d.image.url } : {}),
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
      <header className="relative isolate bg-navy-950 text-ivory-50">
        <MediaFrame image={d.image} sizes="100vw" priority className="absolute inset-0 -z-10 opacity-70" />
        <div className="container-page flex min-h-[52vh] flex-col justify-end pt-16 pb-12 lg:pb-16">
          <div className="[&_a]:text-ivory-50/80 [&_li]:text-ivory-50/80 [&_span]:text-ivory-50">
            <Breadcrumbs
              label={t.site.breadcrumb}
              items={[
                { href: base, label: t.nav.home },
                { href: `${base}/destinations`, label: t.destinations.title },
                { label: d.name },
              ]}
            />
          </div>
          <h1 className="mt-6 text-display-xl">{d.name}</h1>
          {d.intro && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ivory-50/90">{d.intro}</p>}
        </div>
      </header>

      <div className="container-page grid gap-12 py-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:py-20">
        <RichText doc={d.body} />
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
        { list: d.tours, title: interpolate(t.destinations.toursHere, { name: d.name }) },
        { list: d.excursions, title: interpolate(t.destinations.excursionsHere, { name: d.name }) },
      ]
        .filter((g) => g.list.length > 0)
        .map((g) => (
          <section key={g.title} className="container-page pb-16">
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
