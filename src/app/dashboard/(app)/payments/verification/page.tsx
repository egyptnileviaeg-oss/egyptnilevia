import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listPayments, METHOD_LABEL } from "@/server/modules/payments";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { cairo, usd } from "../../bookings/labels";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader } from "../../ui";
import { VerifyForm } from "../PaymentForms";

export const metadata: Metadata = { title: "Payment verification" };

export default async function VerificationPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "payment:verify")) return <NoAccess />;
  const { rows } = await listPayments(actor, { status: "PENDING_VERIFICATION" });
  const manual = rows.filter((p) => p.method !== "PAYPAL");
  const paypal = rows.filter((p) => p.method === "PAYPAL");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Payment verification"
        description="Transfers travellers told us about. Check the money arrived in the account, then approve it; approving confirms a booking that was waiting for payment."
      />
      {manual.length === 0 && <p className="text-grey-500">Nothing to check right now.</p>}
      <ul className="flex flex-col gap-4">
        {manual.map((p) => (
          <li
            key={p.id}
            className="grid gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card md:grid-cols-[1fr_auto]"
          >
            <div className="flex flex-col gap-1 text-sm">
              <p className="text-base font-medium text-admin-900">
                {usd(p.amount, p.currency)} by {METHOD_LABEL[p.method]}
              </p>
              <p>
                <Link href={`/dashboard/bookings/${p.booking.id}`} className={inlineLink}>
                  {p.booking.reference}
                </Link>{" "}
                · {p.booking.contactName} · booking total {usd(p.booking.total, p.currency)}, received so far{" "}
                {usd(p.booking.paid, p.currency)}
              </p>
              <p className="text-grey-500">
                Sent {cairo.format(p.createdAt)}
                {p.customerReference && ` · transaction ${p.customerReference}`}
                {p.booking.paymentDueAt && ` · payment due ${cairo.format(p.booking.paymentDueAt)}`}
              </p>
              {p.proofAssetId ? (
                <a
                  href={`/api/dashboard/payments/${p.id}/proof`}
                  target="_blank"
                  rel="noopener"
                  className={inlineLink}
                >
                  Open receipt
                </a>
              ) : (
                <p className="text-grey-500">No receipt attached; match the transaction number.</p>
              )}
            </div>
            <div className="md:w-80">
              <VerifyForm id={p.id} />
            </div>
          </li>
        ))}
      </ul>
      {paypal.length > 0 && (
        <section className="text-sm">
          <h2 className="font-semibold text-admin-900">Held by PayPal</h2>
          <p className="text-grey-500">
            PayPal is reviewing these; they update on their own when PayPal finishes.
          </p>
          <ul className="mt-2 list-disc ps-5">
            {paypal.map((p) => (
              <li key={p.id}>
                <Link href={`/dashboard/bookings/${p.booking.id}`} className={inlineLink}>
                  {p.booking.reference}
                </Link>{" "}
                {usd(p.amount, p.currency)} since {cairo.format(p.createdAt)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
