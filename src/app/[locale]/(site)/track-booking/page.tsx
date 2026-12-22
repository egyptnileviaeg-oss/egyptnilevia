import type { Metadata } from "next";
import { PageHeader } from "@/components/public/PageHeader";
import { TrackForm } from "@/components/public/forms/TrackForm";
import { getMessages } from "@/i18n/dictionary";
import { sameInAll } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return {
    title: t.track.title,
    description: t.track.intro,
    alternates: sameInAll(locale, "/track-booking"),
    // A lookup form for existing customers: useful as a link, not as a search result.
    robots: { index: false, follow: true },
  };
}

export default async function TrackBookingPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.track.title }]}
        title={t.track.title}
        intro={t.track.intro}
      />
      <div className="container-page max-w-2xl py-12 lg:py-16">
        <TrackForm
          locale={locale}
          labels={{
            reference: t.track.reference,
            referenceHint: t.track.referenceHint,
            email: t.track.email,
            submit: t.track.submit,
            sending: t.forms.sending,
            resultTitle: t.track.resultTitle,
            experience: t.track.experience,
            travelDate: t.track.travelDate,
            travellers: t.track.travellers,
            status: t.track.status,
            payment: t.track.payment,
            total: t.track.total,
            paid: t.track.paid,
            statuses: t.track.statuses,
            paymentStatuses: t.track.paymentStatuses,
            payNow: t.pay.payNow,
          }}
        />
      </div>
    </>
  );
}
