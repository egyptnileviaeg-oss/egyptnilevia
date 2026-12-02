import Link from "next/link";
import {
  bookingPayments,
  METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  REFUND_STATUS_LABEL,
} from "@/server/modules/payments";
import { cairoDate } from "@/server/modules/booking/time";
import { hasPermission } from "@/server/modules/rbac/permissions";
import type { StaffActor } from "@/server/modules/rbac/authorize";
import { cairo, usd } from "../bookings/labels";
import { inlineLink } from "../ui";
import { PAYMENT_STATE_LABEL } from "./labels";
import { RecordPaymentForm, RefundForm, VerifyForm } from "./PaymentForms";

/** Payments panel on the booking page: what is paid and owed, each payment, and the actions allowed. */
export async function BookingPayments({
  actor,
  bookingId,
  status,
}: {
  actor: StaffActor;
  bookingId: string;
  status: string;
}) {
  if (!hasPermission(actor.permissions, "payment:view")) return null;
  const data = await bookingPayments(actor, bookingId);
  if (!data) return null;
  const can = (p: "payment:verify" | "payment:refund") => hasPermission(actor.permissions, p);
  const l = data.ledger;
  const money = (v: string) => usd(v, data.currency);
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card">
      <h2 className="font-semibold text-admin-900">Payments</h2>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-grey-500">Status</dt>
          <dd>{PAYMENT_STATE_LABEL[l.paymentStatus]}</dd>
        </div>
        <div>
          <dt className="text-grey-500">Received (after refunds)</dt>
          <dd className="tabular-nums">{money(l.net)}</dd>
        </div>
        {data.depositDue && (
          <div>
            <dt className="text-grey-500">Deposit</dt>
            <dd className="tabular-nums">{money(data.depositDue)}</dd>
          </div>
        )}
        <div>
          <dt className="text-grey-500">Still to pay</dt>
          <dd className="font-medium tabular-nums">{money(l.balance)}</dd>
        </div>
      </dl>
      {data.payments.length > 0 && (
        <ul className="divide-y divide-grey-200 text-sm">
          {data.payments.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 py-3">
              <div className="flex flex-wrap justify-between gap-2">
                <span>
                  {METHOD_LABEL[p.method]} · {PAYMENT_STATUS_LABEL[p.status]}
                </span>
                <span className="tabular-nums">{money(p.amount)}</span>
              </div>
              <span className="text-grey-500">
                {cairo.format(p.paidAt ?? p.createdAt)}
                {p.verifiedBy && ` · checked by ${p.verifiedBy}`}
                {(p.providerCaptureId ?? p.customerReference) &&
                  ` · ref ${p.providerCaptureId ?? p.customerReference}`}
              </span>
              {p.rejectionReason && <span className="text-danger-600">Rejected: {p.rejectionReason}</span>}
              {p.hasProof && (
                <a
                  href={`/api/dashboard/payments/${p.id}/proof`}
                  target="_blank"
                  rel="noopener"
                  className={inlineLink}
                >
                  Open receipt from traveller
                </a>
              )}
              {p.status === "PENDING_VERIFICATION" && p.method !== "PAYPAL" && can("payment:verify") && (
                <VerifyForm id={p.id} />
              )}
              {p.status === "PENDING_VERIFICATION" && p.method === "PAYPAL" && (
                <span className="text-grey-500">
                  PayPal is holding this payment for review; it updates automatically.
                </span>
              )}
              {p.status === "COMPLETED" && Number(p.refundable) > 0 && can("payment:refund") && (
                <div>
                  <RefundForm
                    id={p.id}
                    bookingId={bookingId}
                    max={p.refundable}
                    paypal={p.method === "PAYPAL"}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {data.refunds.length > 0 && (
        <div className="text-sm">
          <h3 className="font-medium text-admin-900">Refunds</h3>
          <ul className="mt-1 divide-y divide-grey-200">
            {data.refunds.map((r) => (
              <li key={r.id} className="flex flex-col py-2">
                <span className="flex justify-between gap-2">
                  <span>{REFUND_STATUS_LABEL[r.status]}</span>
                  <span className="tabular-nums">−{money(r.amount)}</span>
                </span>
                <span className="text-grey-500">
                  {cairo.format(r.processedAt ?? r.createdAt)}
                  {r.by && ` · ${r.by}`} · {r.reason}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {can("payment:verify") && !["REFUNDED", "PENDING"].includes(status) && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-admin-900">
            Record a payment received outside the website
          </summary>
          <div className="mt-3">
            <RecordPaymentForm bookingId={bookingId} balance={l.balance} today={cairoDate(new Date())} />
          </div>
        </details>
      )}
      <p className="text-sm">
        <Link href="/dashboard/payments" className={inlineLink}>
          All payments
        </Link>
      </p>
    </section>
  );
}
