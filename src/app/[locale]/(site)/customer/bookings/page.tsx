import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookingStatus, dayLabel, panel, PortalTitle } from "@/components/customer/portal-ui";
import { money } from "@/components/public/format";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { requireCustomer } from "@/server/modules/auth/session";
import { claimGuestBookings, listMyBookings, type BookingCard } from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.bookings.title, robots: { index: false, follow: false } };
}

export default async function MyBookingsPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PortalTitle title={t.portal.bookings.title} intro={t.portal.bookings.intro} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Lists locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Lists({ locale, t }: { locale: Locale; t: Messages }) {
  const { user } = await requireCustomer(locale, `/${locale}/customer/bookings`);
  await claimGuestBookings(user);
  const { upcoming, past } = await listMyBookings(user.id);
  const b = t.portal.bookings;
  if (upcoming.length === 0 && past.length === 0) {
    return (
      <div className={`${panel} text-center`}>
        <p className="text-grey-700">{b.none}</p>
        <ButtonLink href={`/${locale}/excursions`} variant="secondary" className="mt-5">
          {t.portal.overview.browse}
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-10">
      <Section
        id="upcoming"
        title={b.upcoming}
        empty={b.noneUpcoming}
        rows={upcoming}
        locale={locale}
        t={t}
      />
      <Section id="past" title={b.past} empty={b.nonePast} rows={past} locale={locale} t={t} />
    </div>
  );
}

function Section({
  id,
  title,
  empty,
  rows,
  locale,
  t,
}: {
  id: string;
  title: string;
  empty: string;
  rows: BookingCard[];
  locale: Locale;
  t: Messages;
}) {
  const b = t.portal.bookings;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-4 text-lg font-semibold text-navy-900">
        {title} <span className="font-normal text-grey-500">({rows.length})</span>
      </h2>
      {rows.length === 0 ? (
        <p className="text-grey-700">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li
              key={r.id}
              className="relative border border-grey-200 bg-white p-5 transition-shadow hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-xl text-navy-900">
                    <Link
                      href={`/${locale}/customer/bookings/${r.reference}`}
                      className="outline-none after:absolute after:inset-0 focus-visible:underline"
                    >
                      {r.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-grey-700">
                    {dayLabel(r.travelDate, locale)}
                    {r.startTime && (
                      <>
                        , <bdi>{r.startTime}</bdi>
                      </>
                    )}
                  </p>
                </div>
                <BookingStatus status={r.status} label={t.track.statuses[r.status]} />
              </div>
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <div className="flex gap-1.5">
                  <dt className="text-grey-500">{b.reference}:</dt>
                  <dd className="font-mono">
                    <bdi>{r.reference}</bdi>
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-grey-500">{b.travellers}:</dt>
                  <dd>{r.seats}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-grey-500">{b.total}:</dt>
                  <dd>{money(r.total, r.currency, locale)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
