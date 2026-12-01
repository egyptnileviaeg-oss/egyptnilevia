import type { Metadata } from "next";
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
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { requireCustomer } from "@/server/modules/auth/session";
import { listMyPayments, paymentMethodLabels } from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.payments.title, robots: { index: false, follow: false } };
}

export default async function PaymentsPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PortalTitle title={t.portal.payments.title} intro={t.portal.payments.intro} />
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <Payments locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Payments({ locale, t }: { locale: Locale; t: Messages }) {
  const { user } = await requireCustomer(locale, `/${locale}/customer/payments`);
  const [{ payments, balances }, methods] = await Promise.all([
    listMyPayments(user.id),
    paymentMethodLabels(locale),
  ]);
  const p = t.portal.payments;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="balances" className={panel}>
        <h2 id="balances" className="text-lg font-semibold text-navy-900">
          {p.balances}
        </h2>
        {balances.length === 0 ? (
          <p className="mt-3 text-grey-700">{p.noBalances}</p>
        ) : (
          <ul className="mt-4 divide-y divide-grey-200">
            {balances.map((b) => (
              <li key={b.reference} className="flex flex-wrap items-start justify-between gap-3 py-4">
                <div>
                  <p className="font-medium text-charcoal-900">
                    <TextLink href={`/${locale}/customer/bookings/${b.reference}`}>{b.title}</TextLink>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-grey-700">
                    <bdi className="font-mono">{b.reference}</bdi> · {dayLabel(b.travelDate, locale)}
                    <BookingStatus status={b.status} label={t.track.statuses[b.status]} />
                  </p>
                  {b.method && (
                    <p className="mt-1 text-sm text-grey-500">
                      {p.method}: {methods[b.method] ?? b.method}
                    </p>
                  )}
                  {b.paymentDueAt && (
                    <p className="mt-1 text-sm text-warning-600">
                      {interpolate(p.payBy, { date: momentLabel(b.paymentDueAt, locale) })}
                    </p>
                  )}
                </div>
                <p className="text-end">
                  <span className="block text-sm text-grey-500">{p.due}</span>
                  <bdi className="font-display text-2xl text-navy-900 tabular-nums">
                    {money(b.due, b.currency, locale)}
                  </bdi>
                  {b.payKey && (
                    <span className="mt-2 block">
                      <TextLink href={`/${locale}/pay/${b.reference}?k=${b.payKey}`}>{t.pay.payNow}</TextLink>
                    </span>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-sm">
          <TextLink href={`/${locale}/how-to-pay`}>{p.howToPay}</TextLink>
        </p>
      </section>

      <section aria-labelledby="history" className={panel}>
        <h2 id="history" className="text-lg font-semibold text-navy-900">
          {p.history}
        </h2>
        {payments.length === 0 ? (
          <p className="mt-3 text-grey-700">{p.noPayments}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-start text-grey-500">
                <tr>
                  <th scope="col" className="py-2 text-start font-medium">
                    {p.date}
                  </th>
                  <th scope="col" className="py-2 text-start font-medium">
                    {p.booking}
                  </th>
                  <th scope="col" className="py-2 text-start font-medium">
                    {p.method}
                  </th>
                  <th scope="col" className="py-2 text-start font-medium">
                    {p.status}
                  </th>
                  <th scope="col" className="py-2 text-end font-medium">
                    {p.amount}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-grey-200">
                {payments.map((x) => (
                  <tr key={x.id}>
                    <td className="py-2">{momentLabel(x.paidAt ?? x.createdAt, locale)}</td>
                    <td className="py-2 font-mono">
                      <bdi>{x.reference}</bdi>
                    </td>
                    <td className="py-2">{methods[x.method] ?? x.method}</td>
                    <td className="py-2">{p.statuses[x.status]}</td>
                    <td className="py-2 text-end tabular-nums">
                      <bdi>{money(x.amount, x.currency, locale)}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
