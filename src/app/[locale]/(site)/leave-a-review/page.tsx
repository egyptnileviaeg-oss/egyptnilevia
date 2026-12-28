import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/public/PageHeader";
import { OpenReviewForm } from "@/components/public/forms/OpenReviewForm";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { pageMeta } from "@/lib/seo";
import { getProductCards } from "@/server/modules/public";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return pageMeta({
    locale,
    siteName: t.meta.siteName,
    title: t.pages.reviewTitle,
    description: t.seo.reviewDescription,
    path: "/leave-a-review",
  });
}

/** Open to everyone (D-081): reviews wait for approval in the dashboard before they are published. */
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
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <Form locale={locale} t={t} />
        </Suspense>
      </div>
    </>
  );
}

async function Form({ locale, t }: { locale: Locale; t: Messages }) {
  const trips = (await getProductCards(locale))
    .map((p) => ({ code: p.code, title: p.title }))
    .sort((a, b) => a.title.localeCompare(b.title, locale));
  const r = t.portal.reviews;
  return (
    <OpenReviewForm
      locale={locale}
      trips={trips}
      labels={{
        name: t.contact.name,
        email: t.contact.emailField,
        emailHint: t.pages.reviewEmailHint,
        trip: t.pages.reviewTrip,
        choose: t.pages.reviewChoose,
        rating: r.rating,
        ratingValue: r.ratingValue,
        message: r.body,
        messageHint: r.bodyHint,
        consent: t.pages.reviewConsent,
        send: r.submit,
        sending: t.forms.sending,
        sent: r.sent,
        honeypot: t.forms.honeypot,
      }}
    />
  );
}
