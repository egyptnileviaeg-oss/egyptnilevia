import type { Metadata } from "next";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { getMessages } from "@/i18n/dictionary";
import { sameInAll } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: t.pages.reviewTitle, alternates: sameInAll(locale, "/leave-a-review") };
}

/** Reviews are verified: they are written from the personal link sent after a completed trip (Phase 5). */
export default async function LeaveReviewPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.pages.reviewTitle }]}
        title={t.pages.reviewTitle}
        intro={t.pages.reviewBody}
      />
      <div className="container-page max-w-3xl py-12 lg:py-16">
        <p className="text-grey-700">{t.pages.reviewQuestion}</p>
        <ButtonLink href={`/${locale}/contact`} variant="secondary" className="mt-6">
          {t.pages.contactUs}
        </ButtonLink>
      </div>
    </>
  );
}
