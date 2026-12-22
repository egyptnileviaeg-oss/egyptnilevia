import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/public/ContentPages";
import { PageHeader } from "@/components/public/PageHeader";
import { PageCarousel } from "@/components/public/ContentPages";
import { RichText } from "@/components/content/RichText";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { pageMeta } from "@/lib/seo";
import { getPage, getPaymentMethods } from "@/server/modules/public";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return pageMeta({
    locale,
    siteName: t.meta.siteName,
    title: t.footer.howToPay,
    description: t.seo.howToPayDescription,
    path: "/how-to-pay",
  });
}

/**
 * Lists only the payment methods that are enabled and described in this language (Phase 9 configures
 * them). With none enabled, the page says honestly how payment works until online booking opens.
 */
export default async function HowToPayPage() {
  const { locale, t } = await getMessages();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HowToPay locale={locale} t={t} />
    </Suspense>
  );
}

async function HowToPay({ locale, t }: { locale: Locale; t: Messages }) {
  const [page, methods] = await Promise.all([getPage(locale, "how-to-pay"), getPaymentMethods(locale)]);
  return (
    <>
      <PageHeader
        dark
        image={page?.hero}
        intro={page?.seoDescription}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: page?.title ?? t.footer.howToPay }]}
        title={page?.title ?? t.footer.howToPay}
      />
      <div className="container-page max-w-3xl py-12 lg:py-16">
        {page && <RichText doc={page.body} className="text-[1.05rem] leading-[1.85]" />}
        {page && <PageCarousel images={page.gallery} t={t} />}
        <h2 className="mt-12 text-display-md font-display text-navy-900">{t.pages.howToPayMethods}</h2>
        {methods.length > 0 ? (
          <ul className="mt-6 divide-y divide-grey-200 border-y border-grey-200">
            {methods.map((m) => (
              <li key={m.code} className="py-5">
                <h3 className="font-medium text-navy-900">{m.label}</h3>
                {m.instructions && <p className="mt-2 whitespace-pre-line text-grey-700">{m.instructions}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-grey-700">{t.pages.howToPayNone}</p>
        )}
      </div>
    </>
  );
}
