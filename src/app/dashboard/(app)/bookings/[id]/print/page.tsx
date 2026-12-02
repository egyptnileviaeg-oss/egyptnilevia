import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { requireStaff } from "@/server/modules/auth/session";
import { getBookingForStaff } from "@/server/modules/booking";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../../NoAccess";
import { BOOKING_STATUS_LABEL, day, usd } from "../../labels";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "Booking voucher" };

const PAX: Record<string, string> = { ADULT: "Adult", CHILD: "Child", INFANT: "Infant" };

/** A one-page summary staff can print or save as PDF for the driver, guide or traveller. */
export default async function BookingPrintPage({ params }: PageProps<"/dashboard/bookings/[id]/print">) {
  const { actor } = await requireStaff();
  if (
    !hasPermission(actor.permissions, "booking:view") &&
    !hasPermission(actor.permissions, "booking:view_own")
  )
    return <NoAccess />;
  const b = await getBookingForStaff(actor, (await params).id);
  if (!b) notFound();
  const rows: [string, string | null][] = [
    ["Reference", b.reference],
    ["Status", BOOKING_STATUS_LABEL[b.status]],
    ["Experience", `${b.title} (${b.code})`],
    ["Date", day(b.travelDate)],
    ["Start time (Cairo)", b.startTime ?? "To be agreed"],
    ["Lead traveller", b.contactName],
    ["Phone", b.contactPhone],
    ["Email", b.contactEmail],
    ["Pickup", [b.pickupPoint?.name, b.pickupDetails].filter(Boolean).join(" · ") || null],
    ["Total", usd(b.total.toFixed(2), b.currency)],
    ["Paid", usd(b.amountPaid.toFixed(2), b.currency)],
  ];
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6 bg-white p-8 text-charcoal-900 print:p-0">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/dashboard/bookings/${b.id}`} className="text-sm text-blue-600 hover:underline">
          ← Back to the booking
        </Link>
        <PrintButton />
      </div>
      <header className="flex items-center justify-between border-b border-grey-200 pb-4">
        <Logo variant="full-color" height={72} />
        <h1 className="text-xl font-semibold text-admin-900">Booking voucher</h1>
      </header>
      <dl className="grid grid-cols-[180px_1fr] gap-y-2 text-sm">
        {rows
          .filter((r): r is [string, string] => !!r[1])
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-grey-500">{k}</dt>
              <dd className={k === "Reference" ? "font-mono font-semibold" : undefined}>{v}</dd>
            </div>
          ))}
      </dl>
      <section>
        <h2 className="text-base font-semibold text-admin-900">Travellers ({b.seats})</h2>
        <ol className="mt-2 list-decimal ps-5 text-sm">
          {b.travellers.map((t) => (
            <li key={t.id}>
              {t.fullName} <span className="text-grey-500">({PAX[t.paxType]})</span>
            </li>
          ))}
        </ol>
      </section>
      {b.customerNotes && (
        <section>
          <h2 className="text-base font-semibold text-admin-900">Notes from the traveller</h2>
          <p className="mt-1 text-sm whitespace-pre-line">{b.customerNotes}</p>
        </section>
      )}
    </article>
  );
}
