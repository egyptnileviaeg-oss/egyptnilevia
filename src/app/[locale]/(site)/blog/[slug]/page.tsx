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
  const alt = alternates(locale, (l) => (a.slugs[l] ? `/${l}/blog/${a.slugs[l]}` : null));
  const og = a.ogImage ?? a.image;
  return {
    title: a.seoTitle ?? a.title,
    description: a.seoDescription ?? a.excerpt ?? undefined,
    alternates: a.canonicalUrl ? { ...alt, canonical: a.canonicalUrl.startsWith("/") ? siteUrl(a.canonicalUrl) : a.canonicalUrl } : alt,
    ...(a.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "article",
      title: a.seoTitle ?? a.title,
      description: a.seoDescription ?? a.excerpt ?? undefined,
      publishedTime: a.publishedAt ?? undefined,
      images: og ? [{ url: siteUrl(og.url), alt: og.alt }] : undefined,
    },
    twitter: { card: og ? "summary_large_image" : "summary" },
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
      <header className="relative overflow-hidden bg-navy-950 text-white">
        {a.image && <MediaFrame image={a.image} sizes="100vw" priority className="absolute! inset-0 opacity-40" />}
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/75 to-navy-950/40" />
        <div className="container-page relative max-w-4xl pt-12 pb-16 lg:pt-16 lg:pb-24">
          <Breadcrumbs
            light
            label={t.site.breadcrumb}
            items={[
              { href: base, label: t.nav.home },
              { href: `${base}/blog`, label: t.lux.blog.title },
              { label: a.title },
            ]}
          />
          {a.category && (
            <p className="mt-10 flex items-center gap-3 text-[0.72rem] font-semibold tracking-[0.24em] text-gold-400 uppercase rtl:tracking-normal">
              <span aria-hidden className="h-px w-8 bg-gold-500" />
              {a.category.name}
            </p>
          )}
          <h1 className="mt-4 font-display text-[clamp(2.4rem,5vw,4.25rem)] leading-[1.05] text-balance">{a.title}</h1>
          {a.excerpt && <p className="mt-5 max-w-3xl text-lg leading-relaxed text-white/80">{a.excerpt}</p>}
          <p className="mt-8 flex flex-wrap gap-x-6 gap-y-1 border-t border-white/15 pt-5 text-sm text-white/75">
            {a.author && <span>{interpolate(t.guide.byAuthor, { author: a.author })}</span>}
            {a.publishedAt && (
              <time dateTime={a.publishedAt}>
                {interpolate(t.guide.publishedOn, { date: formatDate(a.publishedAt, locale) })}
              </time>
            )}
            {a.readingMinutes && <span>{interpolate(t.guide.readingTime, { minutes: a.readingMinutes })}</span>}
          </p>
        </div>
      </header>
      <div className="container-page max-w-3xl py-12 lg:py-16">
        <RichText doc={a.body} className="text-[1.075rem] leading-[1.85]" />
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
            <ul className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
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
