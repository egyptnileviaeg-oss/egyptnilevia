import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import { assignableStaff, getBookingForStaff, productPickupPoints } from "@/server/modules/booking";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { BookingPayments } from "../../payments/BookingPayments";
import { BookingNoteForm, CancelForm, ConfirmForm } from "../BookingActions";
import { AssignForm, DetailsForm } from "../BookingEdit";
import { BOOKING_STATUS_LABEL, cairo, day, EVENT_LABEL, SEAT_LABEL, usd } from "../labels";

export const metadata: Metadata = { title: "Booking" };

const PAX: Record<string, string> = { ADULT: "Adult", CHILD: "Child", INFANT: "Infant" };

export default async function BookingPage({ params }: PageProps<"/dashboard/bookings/[id]">) {
  const { actor } = await requireStaff();
  if (
    !hasPermission(actor.permissions, "booking:view") &&
    !hasPermission(actor.permissions, "booking:view_own")
  )
    return <NoAccess />;
  const b = await getBookingForStaff(actor, (await params).id);
  if (!b) notFound();
  const can = (p: Permission) => hasPermission(actor.permissions, p);
  const open = ["PENDING", "AWAITING_PAYMENT", "CONFIRMED"].includes(b.status);
  const lineLabel = (l: (typeof b.lines)[number]) =>
    l.kind === "DISCOUNT"
      ? `Discount (${l.label})`
      : l.label || (l.kind === "GROUP" ? "Group / private price" : (PAX[l.paxType ?? ""] ?? l.kind));
  const facts: [string, string | null][] = [
    ["Status", BOOKING_STATUS_LABEL[b.status]],
    [
      "Places",
      `${b.seats} · ${SEAT_LABEL[b.seatState] ?? b.seatState}${b.holdExpiresAt ? ` until ${cairo.format(b.holdExpiresAt)}` : ""}`,
    ],
    ["Payment due by", b.paymentDueAt ? cairo.format(b.paymentDueAt) : null],
    ["Email", b.contactEmail],
    ["Phone", b.contactPhone],
    ["Country", b.contactCountry],
    ["Language", b.locale.toUpperCase()],
    ["Preferred payment", b.preferredPaymentMethod],
    ["Pickup", [b.pickupPoint?.name, b.pickupDetails].filter(Boolean).join(" · ") || null],
    ["Booked (Cairo)", cairo.format(b.createdAt)],
    ["Made", b.source === "dashboard" ? "By staff in the dashboard" : "On the website"],
    ["Cancellation reason", b.cancellationReason],
  ];
  const canEdit = can("booking:edit");
  const editable = canEdit && ["PENDING", "AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"].includes(b.status);
  const [staff, pickups] = canEdit
    ? await Promise.all([assignableStaff(actor), productPickupPoints(actor, b.productId)])
    : [[], []];
  const assignedName = b.assignedStaffId
    ? (staff.find((s) => s.id === b.assignedStaffId)?.name ?? b.assignedName)
    : null;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/dashboard/bookings" className="text-sm text-blue-600 hover:underline">
          ← All bookings
        </Link>
        <Link href={`/dashboard/bookings/${b.id}/print`} className="text-sm text-blue-600 hover:underline">
          Printable voucher
        </Link>
      </div>
      <div>
        <h1 className="font-mono text-2xl font-semibold text-admin-900">{b.reference}</h1>
        <p className="mt-1 text-grey-700">
          {b.title} ({b.code}) · {day(b.travelDate)}
          {b.startTime ? `, ${b.startTime} Cairo time` : ", time to be agreed"} · {b.contactName}
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <h2 className="font-semibold text-admin-900">Price</h2>
            <table className="mt-3 w-full text-sm">
              <tbody className="divide-y divide-grey-200">
                {b.lines
                  .filter((l) => l.kind !== "TAX_INCL")
                  .map((l) => (
                    <tr key={l.id}>
                      <td className="py-2">{lineLabel(l)}</td>
                      <td className="py-2 text-end text-grey-500 tabular-nums">
                        {l.quantity} × {usd(l.unitAmount.toString(), b.currency)}
                      </td>
                      <td className="py-2 text-end tabular-nums">
                        {usd(l.lineTotal.toString(), b.currency)}
                      </td>
                    </tr>
                  ))}
                <tr className="font-semibold">
                  <td className="py-2">Total</td>
                  <td />
                  <td className="py-2 text-end tabular-nums">{usd(b.total.toString(), b.currency)}</td>
                </tr>
              </tbody>
            </table>
            {b.lines
              .filter((l) => l.kind === "TAX_INCL")
              .map((l) => (
                <p key={l.id} className="mt-1 text-xs text-grey-500">
                  Includes {l.label}: {usd(l.lineTotal.toString(), b.currency)}
                </p>
              ))}
          </section>
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <h2 className="font-semibold text-admin-900">Travellers</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {b.travellers.map((t) => (
                <li key={t.id}>
                  {t.fullName} <span className="text-grey-500">({PAX[t.paxType]})</span>
                </li>
              ))}
            </ul>
            {b.customerNotes && (
              <>
                <h3 className="mt-5 text-sm font-medium text-admin-900">Notes from the traveller</h3>
                <p className="mt-1 text-sm whitespace-pre-line">{b.customerNotes}</p>
              </>
            )}
          </section>
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <h2 className="font-semibold text-admin-900">History</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {b.events.map((e) => (
                <li key={e.id}>
                  <span className="text-grey-500 tabular-nums">{cairo.format(e.at)}</span> ·{" "}
                  {EVENT_LABEL[e.type] ?? e.type} · {e.actor}
                </li>
              ))}
            </ol>
          </section>
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <h2 className="font-semibold text-admin-900">Internal notes</h2>
            <ul className="mt-3 space-y-3">
              {b.notes.map((n) => (
                <li key={n.id} className="border-s-2 border-grey-200 ps-3 text-sm">
                  <p className="whitespace-pre-line">{n.body}</p>
                  <p className="mt-1 text-grey-500">
                    {n.author}, {cairo.format(n.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
            {b.notes.length === 0 && (
              <p className="mt-2 text-sm text-grey-500">No notes yet. Travellers never see notes.</p>
            )}
            {can("booking:notes") && (
              <div className="mt-5">
                <BookingNoteForm id={b.id} />
              </div>
            )}
          </section>
        </div>
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <dl className="space-y-3 text-sm">
              {facts
                .filter((f): f is [string, string] => !!f[1])
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-grey-500">{k}</dt>
                    <dd className="break-words">{v}</dd>
                  </div>
                ))}
            </dl>
          </section>
          {(canEdit || assignedName) && (
            <section className="flex flex-col gap-5 rounded-xl border border-grey-200 bg-white p-5 shadow-card">
              <h2 className="font-semibold text-admin-900">Handling</h2>
              {canEdit ? (
                <AssignForm
                  key={b.assignedStaffId ?? "none"}
                  id={b.id}
                  current={b.assignedStaffId}
                  staff={staff}
                />
              ) : (
                <p className="text-sm">Handled by {assignedName}</p>
              )}
              {editable && (
                <DetailsForm
                  id={b.id}
                  pickups={pickups}
                  d={{
                    contactName: b.contactName,
                    contactPhone: b.contactPhone ?? "",
                    contactCountry: b.contactCountry ?? "",
                    pickupPointId: b.pickupPointId ?? "",
                    pickupDetails: b.pickupDetails ?? "",
                    customerNotes: b.customerNotes ?? "",
                    travellers: b.travellers.map((t) => ({
                      id: t.id,
                      fullName: t.fullName,
                      paxType: t.paxType,
                    })),
                  }}
                />
              )}
            </section>
          )}
          <BookingPayments actor={actor} bookingId={b.id} status={b.status} />
          {open && (can("booking:confirm") || can("booking:cancel")) && (
            <section className="flex flex-col gap-5 rounded-xl border border-grey-200 bg-white p-5 shadow-card">
              <h2 className="font-semibold text-admin-900">Actions</h2>
              {can("booking:confirm") && b.status !== "CONFIRMED" && (
                <ConfirmForm
                  id={b.id}
                  label={b.status === "PENDING" ? "Confirm request" : "Confirm without waiting for payment"}
                />
              )}
              {can("booking:cancel") && <CancelForm id={b.id} />}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
