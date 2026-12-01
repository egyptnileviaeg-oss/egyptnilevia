import type { Metadata } from "next";
import { Suspense } from "react";
import { TicketForm } from "@/components/customer/PortalForms";
import { dayLabel, PortalTitle } from "@/components/customer/portal-ui";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { requireCustomer } from "@/server/modules/auth/session";
import { ACTIVE_STATUSES } from "@/server/modules/booking/status";
import { listMyBookings } from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.support.newTitle, robots: { index: false, follow: false } };
}

export default async function NewTicketPage({ searchParams }: PageProps<"/[locale]/customer/support/new">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PortalTitle title={t.portal.support.newTitle} intro={t.portal.support.intro} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Form locale={locale} t={t} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Form({
  locale,
  t,
  searchParams,
}: {
  locale: Locale;
  t: Messages;
  searchParams: PageProps<"/[locale]/customer/support/new">["searchParams"];
}) {
  const sp = await searchParams;
  const { user } = await requireCustomer(locale, `/${locale}/customer/support/new`);
  const { upcoming, past } = await listMyBookings(user.id);
  const active = new Set<string>(ACTIVE_STATUSES);
  const bookings = [...upcoming, ...past].map((b) => ({
    reference: b.reference,
    label: `${b.reference} · ${b.title} · ${dayLabel(b.travelDate, locale, "medium")}`,
    cancellable: active.has(b.status),
  }));
  const ref = typeof sp.booking === "string" ? sp.booking.toUpperCase() : "";
  const known = bookings.find((b) => b.reference === ref);
  const kind =
    sp.kind === "CANCELLATION" && known?.cancellable
      ? "CANCELLATION"
      : sp.kind === "BOOKING" && known
        ? "BOOKING"
        : "GENERAL";
  return (
    <TicketForm
      locale={locale}
      t={t.portal.support}
      sending={t.forms.sending}
      bookings={bookings}
      initialKind={kind}
      initialBooking={known ? known.reference : ""}
    />
  );
}
