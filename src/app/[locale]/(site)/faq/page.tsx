import type { Metadata } from "next";
import { Suspense } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { FaqList } from "@/components/public/Cards";
import { PageSkeleton } from "@/components/public/ContentPages";
import { JsonLd } from "@/components/public/JsonLd";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { sameInAll } from "@/lib/seo";
import { getFaqs } from "@/server/modules/public";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: t.pages.faqTitle, description: t.pages.faqIntro, alternates: sameInAll(locale, "/faq") };
}

export default async function FaqPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.pages.faqTitle }]}
        title={t.pages.faqTitle}
        intro={t.pages.faqIntro}
      />
      <div className="container-page max-w-3xl py-12 lg:py-16">
        <Suspense fallback={<PageSkeleton />}>
          <Faqs locale={locale} t={t} />
        </Suspense>
        <aside className="mt-14 border-s-2 border-gold-500 ps-6">
          <h2 className="font-display text-2xl text-navy-900">{t.pages.stillQuestions}</h2>
          <ButtonLink href={`/${locale}/contact`} variant="secondary" className="mt-4">
            {t.pages.contactUs}
          </ButtonLink>
        </aside>
      </div>
    </>
  );
}

async function Faqs({ locale, t }: { locale: Locale; t: Messages }) {
  const items = await getFaqs(locale);
  if (items.length === 0) {
    return (
      <EmptyState
        icon={MessageCircleQuestion}
        title={t.pages.faqEmptyTitle}
        description={t.pages.faqEmptyBody}
        className="border border-grey-200"
      />
    );
  }
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }}
      />
      <FaqList items={items} />
    </>
  );
}
