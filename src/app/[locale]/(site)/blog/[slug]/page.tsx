import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { ArticleCard } from "@/components/public/Cards";
import { PageSkeleton } from "@/components/public/ContentPages";
import { formatDate } from "@/components/public/format";
import { JsonLd } from "@/components/public/JsonLd";
import { Breadcrumbs } from "@/components/public/PageHeader";
import { MediaFrame } from "@/components/public/Media";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { alternates, siteUrl } from "@/lib/seo";
import { getArticle } from "@/server/modules/public";

type Props = PageProps<"/[locale]/blog/[slug]">;

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 by the proxy. */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await getMessages();
  const { slug } = await params;
  const a = await getArticle(locale, decodeURIComponent(slug));
  if (!a) notFound();
  return {
    title: a.seoTitle ?? a.title,
    description: a.seoDescription ?? a.excerpt ?? undefined,
    alternates: alternates(locale, (l) => (a.slugs[l] ? `/${l}/blog/${a.slugs[l]}` : null)),
    openGraph: {
      type: "article",
      publishedTime: a.publishedAt ?? undefined,
      images: a.image ? [{ url: siteUrl(a.image.url), alt: a.image.alt }] : undefined,
    },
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
  const url = siteUrl(`${base}/blog/${a.slug}`);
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
            { "@type": "ListItem", position: 2, name: t.lux.blog.title, item: siteUrl(`${base}/blog`) },
            { "@type": "ListItem", position: 3, name: a.title },
          ],
        }}
      />
      <header className="border-b border-grey-200 bg-white">
        <div className="container-page max-w-4xl py-10 lg:py-14">
          <Breadcrumbs
            label={t.site.breadcrumb}
            items={[
              { href: base, label: t.nav.home },
              { href: `${base}/blog`, label: t.lux.blog.title },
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
      {a.image && (
        <div className="container-page max-w-5xl pt-10">
          <MediaFrame image={a.image} sizes="(min-width: 1024px) 1024px, 100vw" priority className="aspect-[16/8] rounded-2xl" />
        </div>
      )}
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
        <section aria-labelledby="related" className="bg-grey-50 py-14 lg:py-20">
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
