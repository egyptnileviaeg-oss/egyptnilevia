import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { PageSkeleton } from "@/components/public/ContentPages";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { ConsentForm } from "@/components/public/SiteAnalytics";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { alternates } from "@/lib/seo";
import { getPage } from "@/server/modules/public";
import { LEGAL_SLUGS, type LegalSlug } from "@/server/modules/public/constants";

type Props = PageProps<"/[locale]/legal/[slug]">;

const isLegalSlug = (s: string): s is LegalSlug => (LEGAL_SLUGS as readonly string[]).includes(s);

function label(slug: LegalSlug, t: Messages) {
  return {
    "privacy-policy": t.footer.privacy,
    "terms-of-service": t.footer.terms,
    "cookie-policy": t.footer.cookies,
    disclaimer: t.footer.disclaimer,
    "refunds-and-cancellation": t.footer.refunds,
    "cookie-preferences": t.footer.cookiePreferences,
  }[slug];
}

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 by the proxy. */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  const page = await getPage(locale, `legal-${slug}`);
  if (!page) return { title: label(slug, t), robots: { index: false } };
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? undefined,
    alternates: alternates(locale, (l) => (page.locales.includes(l) ? `/${l}/legal/${slug}` : null)),
    // Kept out of search results until a legal review is recorded for this language.
    ...(page.reviewed ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function LegalPage({ params }: Props) {
  const { locale, t } = await getMessages();
  if (!isLegalSlug((await params).slug)) notFound();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Legal params={params} locale={locale} t={t} />
    </Suspense>
  );
}

/**
 * Legal texts are published only after a recorded legal review (FEATURES.md §1). Until then the page
 * says so plainly and is kept out of search results.
 */
async function Legal({ params, locale, t }: { params: Props["params"]; locale: Locale; t: Messages }) {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  const page = await getPage(locale, `legal-${slug}`);
  const title = page?.title ?? label(slug, t);
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: title }]}
        title={title}
      />
      <div className="bg-grey-50">
        <div className="container-page max-w-4xl py-12 lg:py-16">
          {page && !page.reviewed && (
            <p
              role="note"
              className="mb-8 rounded-lg border border-gold-500/50 bg-grey-50 p-4 text-sm text-grey-700"
            >
              {t.pages.legalUnreviewed}
            </p>
          )}
          {page ? (
            <article className="rounded-2xl border border-grey-200 bg-white p-6 sm:p-10">
              <RichText
                doc={page.body}
                className="text-grey-800 [&_li::marker]:text-gold-600 leading-[1.85] [&_h2]:mt-12 [&_h2]:border-t [&_h2]:border-grey-200 [&_h2]:pt-8 [&_h2]:text-2xl [&_h2:first-child]:mt-0 [&_h2:first-child]:border-0 [&_h2:first-child]:pt-0 [&_h3]:mt-8 [&_h3]:text-xl [&_li]:ps-1 [&_strong]:text-navy-900"
              />
            </article>
          ) : (
            <>
              <p className="text-lg text-grey-700">{t.pages.legalPending}</p>
              <ButtonLink href={`/${locale}/contact`} variant="secondary" className="mt-6">
                {t.pages.contactUs}
              </ButtonLink>
            </>
          )}
          {slug === "cookie-preferences" && (
            <div className="mt-8 rounded-2xl border border-grey-200 bg-white p-6">
              <ConsentForm labels={t.consent} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
