import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PrintButton } from "@/components/customer/PrintButton";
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
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { requireCustomer } from "@/server/modules/auth/session";
import { getMyBooking, paymentMethodLabels, type MyBooking } from "@/server/modules/customer";

type Props = PageProps<"/[locale]/customer/bookings/[reference]">;

/**
 * Checked before rendering, so a reference that is not the customer's own answers with a real 404
 * (the same as one that does not exist), never with another customer's data.
 */
export const instant = false;

async function load(locale: Locale, reference: string) {
  await connection();
  const { user } = await requireCustomer(
    locale,
    `/${locale}/customer/bookings/${encodeURIComponent(reference)}`,
  );
  return getMyBooking(user.id, reference);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getMessages();
  const ref = decodeURIComponent((await params).reference);
  return {
    title: interpolate(t.portal.booking.title, { reference: ref.toUpperCase().slice(0, 20) }),
    robots: { index: false, follow: false },
  };
}

export default async function MyBookingPage({ params }: Props) {
  const { locale, t } = await getMessages();
  const b = await load(locale, decodeURIComponent((await params).reference));
  if (!b) notFound();
  const methods = await paymentMethodLabels(locale);
  const p = t.portal.booking;
  const m = (v: string) => money(v, b.currency, locale);
  const balance = b.balance;
  const owing = balance !== "0.00" && !balance.startsWith("-");
  const active = ["PENDING", "AWAITING_PAYMENT", "CONFIRMED"].includes(b.status);
  const base = `/${locale}/customer`;
  const section = b.productType === "TOUR" ? "tours" : "excursions";
  return (
    <article>
      <PortalTitle
        title={interpolate(p.title, { reference: b.reference })}
        action={<BookingStatus status={b.status} label={t.track.statuses[b.status]} />}
      />
      <div className="flex flex-col gap-6">
        {b.status === "AWAITING_PAYMENT" && b.paymentDueAt && (
          <Alert tone="warning">
            {interpolate(p.paymentDue, { date: momentLabel(b.paymentDueAt, locale) })}
          </Alert>
        )}
        {b.openCancellation && (
          <Alert tone="info">{interpolate(p.cancelPending, { reference: b.openCancellation })}</Alert>
        )}

        <section aria-labelledby="summary" className={panel}>
          <h2 id="summary" className="text-lg font-semibold text-navy-900">
            {p.summary}
          </h2>
          <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-[11rem_1fr]">
            <Row label={p.experience}>{b.title}</Row>
            <Row label={p.date}>{dayLabel(b.travelDate, locale, "full")}</Row>
            {b.startTime && (
              <Row label={p.time}>
                <bdi>{b.startTime}</bdi>
              </Row>
            )}
            <Row label={p.travellers}>
              <ul>
                {b.travellers.map((x) => (
                  <li key={x.id}>
                    {x.fullName}{" "}
                    <span className="text-grey-500">
                      (
                      {x.paxType === "CHILD"
                        ? t.booking.lineChild
                        : x.paxType === "INFANT"
                          ? t.booking.lineInfant
                          : t.booking.lineAdult}
                      )
                    </span>
                  </li>
                ))}
              </ul>
            </Row>
            {(b.pickupPoint || b.pickupDetails) && (
              <Row label={p.pickup}>
                {b.pickupPoint}
                {b.pickupDetails && <span className="block text-grey-700">{b.pickupDetails}</span>}
              </Row>
            )}
            {b.customerNotes && <Row label={p.notes}>{b.customerNotes}</Row>}
            <Row label={p.contact}>
              {b.contactName}
              <span className="block text-grey-700">
                <bdi>{b.contactEmail}</bdi>
              </span>
              {b.contactPhone && (
                <span className="block text-grey-700">
                  <bdi>{b.contactPhone}</bdi>
                </span>
              )}
            </Row>
            <Row label={p.bookedOn}>{momentLabel(b.createdAt, locale)}</Row>
          </dl>
        </section>

        <section aria-labelledby="prices" className={panel}>
          <h2 id="prices" className="text-lg font-semibold text-navy-900">
            {p.prices}
          </h2>
          <PriceLines b={b} t={t} m={m} />
          <dl className="mt-4 space-y-1 border-t border-grey-200 pt-4 text-sm">
            <Money label={p.paid} value={m(b.amountPaid)} />
            {b.amountRefunded !== "0.00" && <Money label={p.refunded} value={m(b.amountRefunded)} />}
            {active && owing && <Money label={p.balance} value={m(balance)} strong />}
            {b.depositDue && <Money label={p.deposit} value={m(b.depositDue)} />}
            {b.preferredPaymentMethod && (
              <Money
                label={p.paymentMethod}
                value={methods[b.preferredPaymentMethod] ?? b.preferredPaymentMethod}
              />
            )}
          </dl>
          {active && owing && <p className="mt-4 text-sm text-grey-700">{p.paymentInfo}</p>}
          {b.payments.length === 0 ? (
            <p className="mt-2 text-sm text-grey-500">{p.noPayments}</p>
          ) : (
            <ul className="mt-4 space-y-1 text-sm">
              {b.payments.map((x) => (
                <li key={x.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    {momentLabel(x.paidAt ?? x.createdAt, locale)} · {methods[x.method] ?? x.method} ·{" "}
                    {t.portal.payments.statuses[x.status]}
                  </span>
                  <bdi className="tabular-nums">{money(x.amount, x.currency, locale)}</bdi>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="history" className={panel}>
          <h2 id="history" className="text-lg font-semibold text-navy-900">
            {p.history}
          </h2>
          <ol className="mt-4 space-y-2 border-s border-grey-200 ps-4 text-sm">
            {b.events.map((e) => (
              <li key={e.id}>
                <span className="font-medium text-charcoal-900">
                  {p.events[e.type as keyof Messages["portal"]["booking"]["events"]] ?? e.type}
                </span>{" "}
                <span className="text-grey-500">{momentLabel(e.at, locale)}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="actions" className={`${panel} print:hidden`}>
          <h2 id="actions" className="text-lg font-semibold text-navy-900">
            {p.actions}
          </h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {b.payKey && (
              <ButtonLink href={`/${locale}/pay/${b.reference}?k=${b.payKey}`}>{t.pay.payNow}</ButtonLink>
            )}
            <PrintButton label={p.print} />
            <ButtonLink href={`${base}/support/new?kind=BOOKING&booking=${b.reference}`} variant="secondary">
              {p.ask}
            </ButtonLink>
            {active && !b.openCancellation && (
              <ButtonLink
                href={`${base}/support/new?kind=CANCELLATION&booking=${b.reference}`}
                variant="secondary"
              >
                {p.cancel}
              </ButtonLink>
            )}
            {b.status === "COMPLETED" && !b.review && (
              <ButtonLink href={`${base}/reviews?booking=${b.reference}`}>{p.review}</ButtonLink>
            )}
          </div>
          {b.review && <p className="mt-4 text-sm text-grey-700">{p.reviewed}</p>}
          <p className="mt-4 text-sm text-grey-500">{p.printNote}</p>
          {b.productSlug && (
            <p className="mt-2 text-sm">
              <TextLink href={`/${locale}/${section}/${b.productSlug}`}>{p.viewProduct}</TextLink>
            </p>
          )}
        </section>
      </div>
    </article>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-sm text-grey-500">{label}</dt>
      <dd className="text-charcoal-900">{children}</dd>
    </>
  );
}

function Money({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "font-semibold text-navy-900" : ""}`}>
      <dt className={strong ? "" : "text-grey-700"}>{label}</dt>
      <dd>
        <bdi className="tabular-nums">{value}</bdi>
      </dd>
    </div>
  );
}

/** The price lines stored with the booking (the price the customer agreed to, never recalculated). */
function PriceLines({ b, t, m }: { b: MyBooking; t: Messages; m: (v: string) => string }) {
  const label = (l: MyBooking["lines"][number]) => {
    if (l.kind === "DISCOUNT") return interpolate(t.booking.discount, { code: l.label });
    if (l.label) return l.label;
    if (l.kind === "GROUP") return t.booking.lineGroup;
    return l.paxType === "CHILD"
      ? t.booking.lineChild
      : l.paxType === "INFANT"
        ? t.booking.lineInfant
        : t.booking.lineAdult;
  };
  const shown = b.lines.filter((l) => l.kind !== "TAX" && l.kind !== "TAX_INCL");
  const included = b.lines.filter((l) => l.kind === "TAX_INCL");
  return (
    <div className="mt-4 text-sm">
      <ul className="space-y-2">
        {shown.map((l) => (
          <li key={l.id} className="flex justify-between gap-4">
            <span className="text-grey-700">
              {label(l)}
              {l.quantity > 1 && (
                <span className="block text-xs text-grey-500">
                  {interpolate(t.booking.lineQuantity, { quantity: l.quantity, amount: m(l.unitAmount) })}
                </span>
              )}
            </span>
            <bdi className="shrink-0 tabular-nums">
              {l.lineTotal === "0.00" && l.kind === "PAX" ? t.booking.free : m(l.lineTotal)}
            </bdi>
          </li>
        ))}
      </ul>
      {b.taxTotal !== "0.00" && (
        <p className="mt-2 flex justify-between border-t border-grey-200 pt-2">
          <span className="text-grey-700">{t.portal.booking.taxes}</span>
          <bdi className="tabular-nums">{m(b.taxTotal)}</bdi>
        </p>
      )}
      <p className="mt-3 flex justify-between border-t border-grey-300 pt-3 text-base font-semibold text-navy-900">
        <span>{t.portal.booking.total}</span>
        <bdi className="tabular-nums">{m(b.total)}</bdi>
      </p>
      {included.map((l) => (
        <p key={l.id} className="mt-1 text-xs text-grey-500">
          {interpolate(t.booking.includedTax, { name: l.label, amount: m(l.lineTotal) })}
        </p>
      ))}
    </div>
  );
}
