import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { ArticleCard } from "@/components/public/Cards";
import { PageSkeleton } from "@/components/public/ContentPages";
import { formatDate } from "@/components/public/format";
import { JsonLd } from "@/components/public/JsonLd";
import { Breadcrumbs } from "@/components/public/PageHeader";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { alternates, siteUrl } from "@/lib/seo";
import { getArticle } from "@/server/modules/public";

type Props = PageProps<"/[locale]/travel-guide/[slug]">;

/**
 * Blocking route (D-035): the record is looked up before anything streams, so an unknown or
 * unpublished slug answers with a real 404 status instead of a 200 with a noindex tag.
 */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await getMessages();
  const { slug } = await params;
  const a = await getArticle(locale, decodeURIComponent(slug));
  if (!a) notFound();
  return {
    title: a.seoTitle ?? a.title,
    description: a.seoDescription ?? a.excerpt ?? undefined,
    alternates: alternates(locale, (l) => (a.slugs[l] ? `/${l}/travel-guide/${a.slugs[l]}` : null)),
    openGraph: { type: "article", publishedTime: a.publishedAt ?? undefined },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { locale, t } = await getMessages();
  if (!(await getArticle(locale, decodeURIComponent((await params).slug)))) notFound();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Article params={params} locale={locale} t={t} />
    </Suspense>
  );
}

async function Article({ params, locale, t }: { params: Props["params"]; locale: Locale; t: Messages }) {
  const { slug } = await params;
  const a = await getArticle(locale, decodeURIComponent(slug));
  if (!a) notFound();
  const base = `/${locale}`;
  const url = siteUrl(`${base}/travel-guide/${a.slug}`);
  return (
    <article>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: a.title,
          description: a.excerpt ?? undefined,
          datePublished: a.publishedAt ?? undefined,
          inLanguage: locale,
          url,
          ...(a.author ? { author: { "@type": "Person", name: a.author } } : {}),
          publisher: { "@type": "Organization", name: t.meta.siteName },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: t.nav.home, item: siteUrl(base) },
            { "@type": "ListItem", position: 2, name: t.guide.title, item: siteUrl(`${base}/travel-guide`) },
            { "@type": "ListItem", position: 3, name: a.title },
          ],
        }}
      />
      <header className="border-b border-grey-200 bg-ivory-50">
        <div className="container-page max-w-4xl py-10 lg:py-14">
          <Breadcrumbs
            label={t.site.breadcrumb}
            items={[
              { href: base, label: t.nav.home },
              { href: `${base}/travel-guide`, label: t.guide.title },
              { label: a.title },
            ]}
          />
          {a.category && <p className="eyebrow text-gold-700 mt-8">{a.category.name}</p>}
          <h1 className="mt-4 text-display-lg text-balance text-navy-900">{a.title}</h1>
          {a.excerpt && <p className="mt-5 text-lg leading-relaxed text-grey-700">{a.excerpt}</p>}
          <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-sm text-grey-500">
            {a.author && <span>{interpolate(t.guide.byAuthor, { author: a.author })}</span>}
            {a.publishedAt && (
              <time dateTime={a.publishedAt}>
                {interpolate(t.guide.publishedOn, { date: formatDate(a.publishedAt, locale) })}
              </time>
            )}
            {a.readingMinutes && (
              <span>{interpolate(t.guide.readingTime, { minutes: a.readingMinutes })}</span>
            )}
          </p>
        </div>
      </header>
      <div className="container-page max-w-3xl py-12 lg:py-16">
        <RichText doc={a.body} />
        {a.tags.length > 0 && (
          <div className="mt-12">
            <h2 className="text-sm font-medium text-grey-500">{t.guide.tags}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {a.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full border border-grey-300 px-3 py-1 text-sm text-charcoal-900"
                >
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {a.related.length > 0 && (
        <section aria-labelledby="related" className="bg-ivory-50 py-14 lg:py-20">
          <div className="container-page">
            <h2 id="related" className="text-display-md font-display text-navy-900">
              {t.guide.related}
            </h2>
            <ul className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-3">
              {a.related.map((r) => (
                <li key={r.id}>
                  <ArticleCard a={r} locale={locale} t={t} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </article>
  );
}
