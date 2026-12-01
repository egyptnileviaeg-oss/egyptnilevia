import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listRefunds, METHOD_LABEL, REFUND_STATUS_LABEL } from "@/server/modules/payments";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { cairo, usd } from "../../bookings/labels";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader, tableWrap, td, th } from "../../ui";

export const metadata: Metadata = { title: "Refunds" };

export default async function RefundsPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "payment:view")) return <NoAccess />;
  const rows = await listRefunds(actor);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Refunds"
        description={
          <>
            Refunds are made from the payment on the booking page. Cancelled bookings that still hold money
            are listed under{" "}
            <Link href="/dashboard/payments/outstanding" className={inlineLink}>
              Outstanding balances
            </Link>
            .
          </>
        }
      />
      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className="bg-grey-50 text-grey-500">
            <tr>
              <th className={th}>Date (Cairo)</th>
              <th className={th}>Booking</th>
              <th className={th}>Method</th>
              <th className={th}>Status</th>
              <th className={th}>Reason</th>
              <th className={`${th} text-end`}>Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className={`${td} text-grey-500`}>
                  No refunds yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>{cairo.format(r.processedAt ?? r.createdAt)}</td>
                <td className={td}>
                  <Link href={`/dashboard/bookings/${r.booking.id}`} className={inlineLink}>
                    {r.booking.reference}
                  </Link>{" "}
                  <span className="text-grey-500">{r.booking.contactName}</span>
                </td>
                <td className={td}>{METHOD_LABEL[r.payment.method]}</td>
                <td className={td}>{REFUND_STATUS_LABEL[r.status]}</td>
                <td className={td}>{r.reason}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(r.amount, r.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
