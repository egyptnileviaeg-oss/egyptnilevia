import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/public/PageHeader";
import { money } from "@/components/public/format";
import { ManualPaymentForm, PayPalForm } from "@/components/public/forms/PayForms";
import { FormAlert } from "@/components/public/forms/shared";
import { dayLabel, momentLabel } from "@/components/customer/portal-ui";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { env } from "@/server/env";
import { getPayView, readBankAccounts } from "@/server/modules/payments";

type Props = PageProps<"/[locale]/pay/[reference]">;

/** Private, per-booking page: rendered on request, never prerendered. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.pay.title, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const RESULTS = ["paid", "pending", "failed", "cancelled"] as const;

export default async function PayPage({ params, searchParams }: Props) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.pay.title }]}
        title={t.pay.title}
      />
      <div className="container-page max-w-3xl py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          {Promise.all([params, searchParams]).then(([p, sp]) => (
            <Pay locale={locale} t={t} reference={p.reference} k={one(sp.k)} result={one(sp.result)} />
          ))}
        </Suspense>
      </div>
    </>
  );
}

async function Pay({
  locale,
  t,
  reference,
  k,
  result,
}: {
  locale: Locale;
  t: Messages;
  reference: string;
  k: string;
  result: string;
}) {
  await connection();
  const p = t.pay;
  const [view, bankAccounts] = await Promise.all([getPayView(reference, k, locale), readBankAccounts()]);
  if (!view)
    return (
      <div className="space-y-4">
        <FormAlert tone="error">{p.notFound}</FormAlert>
        <a href={`/${locale}/track-booking`} className="text-blue-600 underline-offset-2 hover:underline">
          {t.track.title}
        </a>
      </div>
    );
  const m = (v: string) => money(v, view.currency, locale);
  const shown = (RESULTS as readonly string[]).includes(result) ? (result as (typeof RESULTS)[number]) : null;
  const paypal = view.methods.find((x) => x.code === "PAYPAL");
  const manual = view.methods.filter((x) => x.code !== "PAYPAL" && x.code !== "CASH_ON_SITE");
  const cash = view.methods.find((x) => x.code === "CASH_ON_SITE");
  const formProps = {
    locale,
    reference: view.reference,
    k: view.token,
    due: view.due,
    deposit: view.deposit,
    money: { due: m(view.due), deposit: view.deposit ? m(view.deposit) : null },
    maxMb: env().PAYMENT_PROOF_MAX_MB,
    t: p,
  };
  const facts: [string, string][] = [
    [p.experience, view.title],
    [p.travelDate, dayLabel(view.travelDate, locale)],
    [p.total, m(view.total)],
    [p.paid, m(view.paid)],
    ...(Number(view.refunded) > 0 ? ([[p.refunded, m(view.refunded)]] as [string, string][]) : []),
    ...(Number(view.pending) > 0 ? ([[p.pendingCheck, m(view.pending)]] as [string, string][]) : []),
    [p.balance, m(view.balance)],
  ];
  return (
    <div className="flex flex-col gap-8">
      {result === "booked" && view.payable && (
        <FormAlert tone="success">{interpolate(p.bookedNotice, { reference: view.reference })}</FormAlert>
      )}
      {shown && (
        <FormAlert tone={shown === "paid" || shown === "pending" ? "success" : "error"}>
          {p.results[shown]}
        </FormAlert>
      )}
      <section aria-labelledby="pay-summary" className="border border-grey-200 bg-ivory-50 p-6 sm:p-8">
        <h2 id="pay-summary" className="font-display text-2xl text-navy-900">
          {p.summary}
        </h2>
        <p className="mt-1 text-sm text-grey-500">
          <bdi>{interpolate(p.intro, { reference: view.reference })}</bdi> ·{" "}
          {t.track.statuses[view.status as keyof typeof t.track.statuses] ?? view.status}
        </p>
        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {facts.map(([k2, v]) => (
            <div key={k2}>
              <dt className="text-sm text-grey-500">{k2}</dt>
              <dd className="mt-0.5 text-navy-900">
                <bdi>{v}</bdi>
              </dd>
            </div>
          ))}
        </dl>
        {view.paymentDueAt && view.payable && (
          <p className="mt-5 text-sm text-warning-600">
            {interpolate(p.dueBy, { date: momentLabel(view.paymentDueAt, locale) })}
          </p>
        )}
      </section>

      {!view.payable ? (
        <p className="text-grey-700">
          {view.status === "PENDING"
            ? p.notYet
            : ["CANCELLED", "REFUNDED", "COMPLETED"].includes(view.status) && Number(view.balance) > 0
              ? p.closed
              : p.nothingDue}
        </p>
      ) : view.methods.length === 0 ? (
        <p className="text-grey-700">{p.noMethods}</p>
      ) : (
        <>
          {paypal && (
            <section aria-labelledby="pay-paypal" className="border border-grey-200 bg-white p-6 sm:p-8">
              <h2 id="pay-paypal" className="font-display text-2xl text-navy-900">
                {p.paypalTitle}
              </h2>
              <p className="mt-2 text-grey-700">{p.paypalBody}</p>
              <div className="mt-5">
                <PayPalForm {...formProps} methods={view.methods} method={paypal} />
              </div>
            </section>
          )}
          {manual.length > 0 && (
            <section aria-labelledby="pay-manual" className="border border-grey-200 bg-white p-6 sm:p-8">
              <h2 id="pay-manual" className="font-display text-2xl text-navy-900">
                {p.manualTitle}
              </h2>
              <p className="mt-2 text-grey-700">{p.manualBody}</p>
              <div className="mt-5">
                <ManualPaymentForm {...formProps} methods={manual} bankAccounts={bankAccounts} />
              </div>
            </section>
          )}
          {cash && (
            <section aria-labelledby="pay-cash" className="border border-grey-200 bg-white p-6 sm:p-8">
              <h2 id="pay-cash" className="font-display text-xl text-navy-900">
                {cash.label}
              </h2>
              {cash.instructions && (
                <p className="mt-2 whitespace-pre-line text-grey-700">{cash.instructions}</p>
              )}
            </section>
          )}
        </>
      )}

      {(view.payments.length > 0 || view.refunds.length > 0) && (
        <section aria-labelledby="pay-history" className="border border-grey-200 bg-white p-6 sm:p-8">
          <h2 id="pay-history" className="font-display text-2xl text-navy-900">
            {p.history}
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-grey-500">
                <tr>
                  <th scope="col" className="py-2 text-start font-medium">
                    {p.date}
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
                {view.payments.map((x) => (
                  <tr key={x.id}>
                    <td className="py-2">{momentLabel(x.date, locale)}</td>
                    <td className="py-2">{x.method}</td>
                    <td className="py-2">{p.statuses[x.status as keyof typeof p.statuses] ?? x.status}</td>
                    <td className="py-2 text-end tabular-nums">
                      <bdi>{money(x.amount, x.currency, locale)}</bdi>
                    </td>
                  </tr>
                ))}
                {view.refunds.map((x) => (
                  <tr key={x.id}>
                    <td className="py-2">{momentLabel(x.date, locale)}</td>
                    <td className="py-2">{p.refunds}</td>
                    <td className="py-2">
                      {p.refundStatuses[x.status as keyof typeof p.refundStatuses] ?? x.status}
                    </td>
                    <td className="py-2 text-end tabular-nums">
                      <bdi>−{money(x.amount, x.currency, locale)}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {view.payments.some((x) => x.status === "COMPLETED") && (
            <p className="mt-5">
              <a
                href={`/${locale}/pay/${view.reference}/receipt?k=${view.token}`}
                className="text-blue-600 underline-offset-2 hover:underline"
              >
                {p.receiptLink}
              </a>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
