import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  BookingStatus,
  dayLabel,
  momentLabel,
  panel,
  PortalTitle,
  TextLink,
} from "@/components/customer/portal-ui";
import { money } from "@/components/public/format";
import { ButtonLink } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { requireCustomer } from "@/server/modules/auth/session";
import {
  claimGuestBookings,
  listMyBookings,
  listMyNotifications,
  listMyTickets,
  unreadCount,
} from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.nav.overview, robots: { index: false, follow: false } };
}

export default async function CustomerHome({ searchParams }: PageProps<"/[locale]/customer">) {
  const { locale, t } = await getMessages();
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Overview locale={locale} t={t} searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({
  locale,
  t,
  searchParams,
}: {
  locale: Locale;
  t: Messages;
  searchParams: PageProps<"/[locale]/customer">["searchParams"];
}) {
  const params = await searchParams;
  const { user } = await requireCustomer(locale, `/${locale}/customer`);
  await claimGuestBookings(user);
  const [{ upcoming }, notifications, unread, tickets] = await Promise.all([
    listMyBookings(user.id),
    listMyNotifications(user.id),
    unreadCount(user.id),
    listMyTickets(user.id),
  ]);
  const o = t.portal.overview;
  const next = upcoming[0];
  const base = `/${locale}/customer`;
  const openTickets = tickets.filter((x) => x.status !== "CLOSED").length;
  return (
    <>
      <PortalTitle title={interpolate(o.title, { name: user.name })} intro={o.intro} />
      <div className="flex flex-col gap-6">
        {params.verified === "1" && !params.error && (
          <Alert tone="success">{t.customer.verifiedNotice}</Alert>
        )}
        {params.error && <Alert tone="error">{t.customer.verifyFailed}</Alert>}
        {!user.emailVerified && (
          <Alert tone="warning" title={o.verifyTitle}>
            {interpolate(o.verifyBody, { email: user.email })}
          </Alert>
        )}

        <section aria-labelledby="next-trip" className={panel}>
          <h2 id="next-trip" className="text-lg font-semibold text-navy-900">
            {o.nextTrip}
          </h2>
          {next ? (
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-display text-2xl text-navy-900">{next.title}</p>
                <p className="mt-1 text-grey-700">
                  {dayLabel(next.travelDate, locale, "full")}
                  {next.startTime && (
                    <>
                      , <bdi>{next.startTime}</bdi>
                    </>
                  )}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-grey-700">
                  <bdi className="font-mono">{next.reference}</bdi>
                  <BookingStatus status={next.status} label={t.track.statuses[next.status]} />
                  <span>{money(next.total, next.currency, locale)}</span>
                </p>
              </div>
              <ButtonLink href={`${base}/bookings/${next.reference}`} variant="secondary">
                {o.viewBooking}
              </ButtonLink>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <p className="text-grey-700">{o.noTrips}</p>
              <ButtonLink href={`/${locale}/excursions`} variant="secondary">
                {o.browse}
              </ButtonLink>
            </div>
          )}
        </section>

        <dl className="grid gap-4 sm:grid-cols-3">
          {[
            { label: o.upcomingCount, value: upcoming.length, href: `${base}/bookings` },
            { label: o.openRequests, value: openTickets, href: `${base}/support` },
            { label: o.unread, value: unread, href: `${base}/notifications` },
          ].map((s) => (
            <div key={s.href} className="border border-grey-200 bg-white p-5">
              <dt className="text-sm text-grey-500">{s.label}</dt>
              <dd className="mt-1 font-display text-3xl text-navy-900">
                <Link
                  href={s.href}
                  className="outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {s.value}
                </Link>
              </dd>
            </div>
          ))}
        </dl>

        {notifications.rows.length > 0 && (
          <section aria-labelledby="latest" className={panel}>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="latest" className="text-lg font-semibold text-navy-900">
                {o.latest}
              </h2>
              <TextLink href={`${base}/notifications`}>{o.allNotifications}</TextLink>
            </div>
            <ul className="mt-4 divide-y divide-grey-200">
              {notifications.rows.slice(0, 3).map((n) => (
                <li key={n.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                  <span className={n.readAt ? "text-grey-700" : "font-medium text-charcoal-900"}>
                    {interpolate(
                      t.portal.notifications.types[
                        n.type as keyof Messages["portal"]["notifications"]["types"]
                      ] ?? n.type,
                      { subject: n.title },
                    )}
                  </span>
                  <span className="text-grey-500">{momentLabel(n.createdAt, locale)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
