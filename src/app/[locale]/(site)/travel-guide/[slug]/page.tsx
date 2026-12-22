import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GuideView } from "@/components/public/GuideView";
import { PageSkeleton } from "@/components/public/ContentPages";
import { JsonLd } from "@/components/public/JsonLd";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { localeInfo } from "@/i18n/config";
import { alternates, siteUrl, socialMeta } from "@/lib/seo";
import { withSeoOverride } from "@/server/modules/seo/settings";
import { getGuide } from "@/server/modules/public";

type Props = PageProps<"/[locale]/travel-guide/[slug]">;

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 or a redirect by the proxy. */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const g = await getGuide(locale, decodeURIComponent((await params).slug));
  if (!g) notFound();
  const title = g.seoTitle ?? interpolate(t.lux.guide.cityGuide, { city: g.city });
  const description = g.seoDescription ?? g.excerpt ?? g.intro?.slice(0, 160) ?? undefined;
  const alt = alternates(locale, (l) => (g.slugs[l] ? `/${l}/travel-guide/${g.slugs[l]}` : null));
  const social = socialMeta({
    title,
    description,
    url: `/${locale}/travel-guide/${g.slug}`,
    image: g.ogImage,
    type: "article",
    siteName: t.meta.siteName,
    locale: localeInfo[locale].hreflang,
  });
  return withSeoOverride({
    title,
    description,
    alternates: g.canonicalUrl ? { ...alt, canonical: g.canonicalUrl } : alt,
    robots: g.noindex ? { index: false, follow: true } : undefined,
    openGraph: { ...social.openGraph, type: "article", publishedTime: g.publishedAt ?? undefined, modifiedTime: g.updatedAt },
    twitter: social.twitter,
  }, "guide", g.id, locale);
}

export default async function CityGuidePage({ params }: Props) {
  const { locale } = await getMessages();
  const slug = decodeURIComponent((await params).slug);
  if (!(await getGuide(locale, slug))) notFound();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guide slug={slug} />
    </Suspense>
  );
}

async function Guide({ slug }: { slug: string }) {
  const { locale, t } = await getMessages();
  const g = await getGuide(locale, slug);
  if (!g) notFound();
  const url = siteUrl(`/${locale}/travel-guide/${g.slug}`);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: g.title,
          description: g.excerpt ?? undefined,
          image: g.hero ? siteUrl(g.hero.url) : undefined,
          datePublished: g.publishedAt ?? undefined,
          dateModified: g.updatedAt,
          inLanguage: locale,
          url,
          about: { "@type": "City", name: g.city },
          publisher: { "@type": "Organization", name: t.meta.siteName },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: t.nav.home, item: siteUrl(`/${locale}`) },
            { "@type": "ListItem", position: 2, name: t.lux.nav.travelGuide, item: siteUrl(`/${locale}/travel-guide`) },
            { "@type": "ListItem", position: 3, name: g.title },
          ],
        }}
      />
      <GuideView g={g} locale={locale} t={t} />
    </>
  );
}
