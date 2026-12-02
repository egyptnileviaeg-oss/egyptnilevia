import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listOutstanding, METHOD_LABEL } from "@/server/modules/payments";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { BOOKING_STATUS_LABEL, cairo, day, usd } from "../../bookings/labels";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader, tableWrap, td, th } from "../../ui";

export const metadata: Metadata = { title: "Outstanding balances" };

export default async function OutstandingPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "payment:view")) return <NoAccess />;
  const { owed, toReturn } = await listOutstanding(actor);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Outstanding balances"
        description="Bookings that still owe money, soonest trip first, and cancelled bookings that still hold money."
      />
      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className="bg-grey-50 text-grey-500">
            <tr>
              <th className={th}>Travel date</th>
              <th className={th}>Booking</th>
              <th className={th}>Status</th>
              <th className={th}>Preferred method</th>
              <th className={`${th} text-end`}>Total</th>
              <th className={`${th} text-end`}>Received</th>
              <th className={`${th} text-end`}>Still owed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {owed.length === 0 && (
              <tr>
                <td colSpan={7} className={`${td} text-grey-500`}>
                  Nothing is owed.
                </td>
              </tr>
            )}
            {owed.map((b) => (
              <tr key={b.id}>
                <td className={td}>{day(b.travelDate)}</td>
                <td className={td}>
                  <Link href={`/dashboard/bookings/${b.id}`} className={inlineLink}>
                    {b.reference}
                  </Link>{" "}
                  <span className="text-grey-500">{b.contactName}</span>
                </td>
                <td className={td}>
                  {BOOKING_STATUS_LABEL[b.status]}
                  {b.paymentDueAt && (
                    <span className="block text-warning-600">due {cairo.format(b.paymentDueAt)}</span>
                  )}
                  {b.toCheck > 0 && (
                    <span className="block text-blue-600">{b.toCheck} payment(s) to check</span>
                  )}
                </td>
                <td className={td}>{b.method ? METHOD_LABEL[b.method] : "—"}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(b.total, b.currency)}</td>
                <td className={`${td} text-end tabular-nums`}>{usd(b.paid, b.currency)}</td>
                <td className={`${td} text-end font-medium tabular-nums`}>{usd(b.balance, b.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-admin-900">Cancelled bookings still holding money</h2>
        {toReturn.length === 0 ? (
          <p className="text-sm text-grey-500">None.</p>
        ) : (
          <ul className="list-disc ps-5 text-sm">
            {toReturn.map((b) => (
              <li key={b.id}>
                <Link href={`/dashboard/bookings/${b.id}`} className={inlineLink}>
                  {b.reference}
                </Link>{" "}
                {b.contactName}: {usd(b.paid, b.currency)} received. Refund it or record why it is kept.
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
