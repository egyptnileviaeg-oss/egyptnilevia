import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PrintButton } from "@/components/customer/PrintButton";
import { dayLabel, momentLabel } from "@/components/customer/portal-ui";
import { money } from "@/components/public/format";
import { FormAlert } from "@/components/public/forms/shared";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { getPayView } from "@/server/modules/payments";

/**
 * Printable payment receipt (D-056): the browser prints it or saves it as a PDF, so every language
 * and script prints with the reader's own fonts. Labelled as not a tax invoice until Q6 is answered.
 */
type Props = PageProps<"/[locale]/pay/[reference]/receipt">;

/** Private, per-booking page: rendered on request, never prerendered. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.pay.receipt, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ReceiptPage({ params, searchParams }: Props) {
  const { locale, t } = await getMessages();
  return (
    <div className="container-page max-w-3xl py-12 lg:py-16 print:py-0">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        {Promise.all([params, searchParams]).then(([p, sp]) => (
          <Receipt locale={locale} t={t} reference={p.reference} k={one(sp.k)} />
        ))}
      </Suspense>
    </div>
  );
}

async function Receipt({
  locale,
  t,
  reference,
  k,
}: {
  locale: Locale;
  t: Messages;
  reference: string;
  k: string;
}) {
  await connection();
  const p = t.pay;
  const view = await getPayView(reference, k, locale);
  if (!view) return <FormAlert tone="error">{p.notFound}</FormAlert>;
  const m = (v: string) => money(v, view.currency, locale);
  const received = view.payments.filter((x) => x.status === "COMPLETED");
  const refunds = view.refunds.filter((x) => x.status === "COMPLETED");
  return (
    <article className="border border-grey-200 bg-white p-6 sm:p-10 print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-grey-200 pb-6">
        <div>
          <p className="font-display text-xl text-navy-900">Egypt Nilevia</p>
          <h1 className="mt-2 font-display text-3xl text-navy-900">{p.receipt}</h1>
        </div>
        <p className="text-end text-sm text-grey-700">
          <bdi>{interpolate(p.intro, { reference: view.reference })}</bdi>
          <br />
          {momentLabel(new Date(), locale)}
        </p>
      </header>
      <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-grey-500">{p.receiptFor}</dt>
          <dd className="text-navy-900">{view.contactName}</dd>
        </div>
        <div>
          <dt className="text-grey-500">{p.experience}</dt>
          <dd className="text-navy-900">{view.title}</dd>
        </div>
        <div>
          <dt className="text-grey-500">{p.travelDate}</dt>
          <dd className="text-navy-900">{dayLabel(view.travelDate, locale)}</dd>
        </div>
        <div>
          <dt className="text-grey-500">{p.total}</dt>
          <dd className="text-navy-900">
            <bdi>{m(view.total)}</bdi>
          </dd>
        </div>
      </dl>
      <table className="mt-8 w-full text-sm">
        <thead className="border-b border-grey-200 text-grey-500">
          <tr>
            <th scope="col" className="py-2 text-start font-medium">
              {p.date}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {p.method}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              #
            </th>
            <th scope="col" className="py-2 text-end font-medium">
              {p.amount}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-grey-200">
          {received.map((x) => (
            <tr key={x.id}>
              <td className="py-2">{momentLabel(x.date, locale)}</td>
              <td className="py-2">{x.method}</td>
              <td className="py-2 font-mono text-xs" dir="ltr">
                {x.reference ?? ""}
              </td>
              <td className="py-2 text-end tabular-nums">
                <bdi>{money(x.amount, x.currency, locale)}</bdi>
              </td>
            </tr>
          ))}
          {refunds.map((x) => (
            <tr key={x.id}>
              <td className="py-2">{momentLabel(x.date, locale)}</td>
              <td className="py-2">{p.refunds}</td>
              <td className="py-2" />
              <td className="py-2 text-end tabular-nums">
                <bdi>−{money(x.amount, x.currency, locale)}</bdi>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-grey-300 font-medium text-navy-900">
          <tr>
            <td colSpan={3} className="py-2">
              {p.paid}
            </td>
            <td className="py-2 text-end tabular-nums">
              <bdi>{m(view.paid)}</bdi>
            </td>
          </tr>
          <tr>
            <td colSpan={3} className="py-2">
              {p.balance}
            </td>
            <td className="py-2 text-end tabular-nums">
              <bdi>{m(view.balance)}</bdi>
            </td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-8 text-sm text-grey-500">{p.receiptNote}</p>
      <div className="mt-8 flex flex-wrap gap-4 print:hidden">
        <PrintButton label={p.print} />
        <a
          href={`/${locale}/pay/${view.reference}?k=${view.token}`}
          className="self-center text-blue-600 underline-offset-2 hover:underline"
        >
          {p.back}
        </a>
      </div>
    </article>
  );
}
