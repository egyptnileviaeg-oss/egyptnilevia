import "server-only";
import { payToken } from "@/server/modules/payments/token";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { localizedField } from "@/server/modules/booking/catalog";
import { ACTIVE_STATUSES, type BookingStatus } from "@/server/modules/booking/status";
import { cairoDate, cairoTime, dateOnly } from "@/server/modules/booking/time";

/**
 * The signed-in customer's bookings. Ownership is `booking.customerId`; every query filters by it,
 * so another customer's reference behaves exactly like one that does not exist (404).
 */
export type PortalUser = { id: string; email: string; emailVerified: boolean };

/**
 * Bookings made as a guest with the same email address join the account once that address is
 * verified (D-043). Idempotent; only bookings without an owner are touched.
 */
export async function claimGuestBookings(user: PortalUser): Promise<number> {
  if (!user.emailVerified) return 0;
  const r = await db.booking.updateMany({
    where: { customerId: null, contactEmail: user.email.toLowerCase() },
    data: { customerId: user.id },
  });
  return r.count;
}

type Snapshot = { title?: string; slug?: string; type?: string; startTime?: string | null };

const cardSelect = {
  id: true,
  reference: true,
  status: true,
  travelDate: true,
  seats: true,
  total: true,
  amountPaid: true,
  currency: true,
  productSnapshot: true,
  createdAt: true,
  departure: { select: { startsAt: true } },
  review: { select: { id: true } },
} as const;

type CardRow = {
  id: string;
  reference: string;
  status: BookingStatus;
  travelDate: Date;
  seats: number;
  total: { toFixed(digits: number): string };
  amountPaid: { toFixed(digits: number): string };
  currency: string;
  productSnapshot: unknown;
  createdAt: Date;
  departure: { startsAt: Date } | null;
  review: { id: string } | null;
};

function card(r: CardRow) {
  const snap = (r.productSnapshot ?? {}) as Snapshot;
  return {
    id: r.id,
    reference: r.reference,
    status: r.status,
    title: snap.title ?? "",
    travelDate: dateOnly(r.travelDate),
    startTime: r.departure ? cairoTime(r.departure.startsAt) : (snap.startTime ?? null),
    seats: r.seats,
    total: r.total.toFixed(2),
    amountPaid: r.amountPaid.toFixed(2),
    currency: r.currency,
    reviewed: !!r.review,
  };
}
export type BookingCard = ReturnType<typeof card>;

/** Upcoming (active, from today in Cairo) and past or closed bookings. */
export async function listMyBookings(userId: string, now = new Date()) {
  const rows = await db.booking.findMany({
    where: { customerId: userId },
    orderBy: [{ travelDate: "asc" }, { createdAt: "asc" }],
    select: cardSelect,
    take: 500,
  });
  const today = cairoDate(now);
  const all = rows.map(card);
  const active = new Set<string>(ACTIVE_STATUSES);
  const upcoming = all.filter((b) => active.has(b.status) && b.travelDate >= today);
  const past = all.filter((b) => !upcoming.includes(b)).reverse();
  return { upcoming, past };
}

export async function getMyBooking(userId: string, reference: string) {
  const ref = reference.trim().toUpperCase();
  if (!/^NLV-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(ref)) return null;
  const b = await db.booking.findFirst({
    where: { reference: ref, customerId: userId },
    include: {
      lines: { orderBy: { id: "asc" } },
      travellers: { select: { id: true, fullName: true, paxType: true } },
      events: { orderBy: { at: "asc" }, select: { id: true, type: true, at: true } },
      departure: { select: { startsAt: true } },
      pickupPoint: { select: { name: true } },
      payments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          method: true,
          status: true,
          amount: true,
          currency: true,
          paidAt: true,
          createdAt: true,
        },
      },
      review: { select: { id: true, status: true } },
      supportTickets: {
        where: { kind: "CANCELLATION", status: { notIn: ["CLOSED"] } },
        select: { reference: true },
        take: 1,
      },
    },
  });
  if (!b) return null;
  const snap = (b.productSnapshot ?? {}) as Snapshot & { pickupPoint?: string | null };
  return {
    id: b.id,
    reference: b.reference,
    status: b.status,
    paymentStatus: b.paymentStatus,
    title: snap.title ?? "",
    productSlug: snap.slug ?? null,
    productType: snap.type === "TOUR" ? ("TOUR" as const) : ("EXCURSION" as const),
    locale: b.locale,
    travelDate: dateOnly(b.travelDate),
    startTime: b.departure ? cairoTime(b.departure.startsAt) : (snap.startTime ?? null),
    seats: b.seats,
    contactName: b.contactName,
    contactEmail: b.contactEmail,
    contactPhone: b.contactPhone,
    pickupPoint: b.pickupPoint?.name ?? snap.pickupPoint ?? null,
    pickupDetails: b.pickupDetails,
    customerNotes: b.customerNotes,
    preferredPaymentMethod: b.preferredPaymentMethod,
    paymentDueAt: b.paymentDueAt,
    currency: b.currency,
    subtotal: b.subtotal.toFixed(2),
    discountTotal: b.discountTotal.toFixed(2),
    taxTotal: b.taxTotal.toFixed(2),
    total: b.total.toFixed(2),
    depositDue: b.depositDue?.toFixed(2) ?? null,
    amountPaid: b.amountPaid.toFixed(2),
    amountRefunded: b.amountRefunded.toFixed(2),
    /** What is still to pay (exact decimal arithmetic; "0.00" or negative means nothing is due). */
    balance: b.total.minus(b.amountPaid.minus(b.amountRefunded)).toFixed(2),
    /** Pay page key while something can be paid. */
    payKey:
      ["AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"].includes(b.status) &&
      b.total.minus(b.amountPaid.minus(b.amountRefunded)).gt(0)
        ? payToken(b.reference)
        : null,
    createdAt: b.createdAt,
    confirmedAt: b.confirmedAt,
    cancelledAt: b.cancelledAt,
    lines: b.lines.map((l) => ({
      id: l.id,
      kind: l.kind,
      label: l.label,
      paxType: l.paxType,
      quantity: l.quantity,
      unitAmount: l.unitAmount.toFixed(2),
      lineTotal: l.lineTotal.toFixed(2),
    })),
    travellers: b.travellers,
    // Only milestones the customer should see; staff notes and internal events stay in the dashboard.
    events: b.events.filter((e) => CUSTOMER_EVENTS.has(e.type)),
    payments: b.payments.map((p) => ({ ...p, amount: p.amount.toFixed(2) })),
    review: b.review,
    openCancellation: b.supportTickets[0]?.reference ?? null,
  };
}
export type MyBooking = NonNullable<Awaited<ReturnType<typeof getMyBooking>>>;

const CUSTOMER_EVENTS = new Set([
  "created",
  "confirmed",
  "accepted_awaiting_payment",
  "cancelled",
  "payment_expired",
  "started",
  "completed",
  "paid_confirmed",
  "refunded",
]);

/** Payments across all of the customer's bookings, newest first. */
export async function listMyPayments(userId: string) {
  const [payments, bookings] = await Promise.all([
    db.payment.findMany({
      where: { booking: { customerId: userId } },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        method: true,
        status: true,
        amount: true,
        currency: true,
        paidAt: true,
        createdAt: true,
        booking: { select: { reference: true } },
      },
    }),
    db.booking.findMany({
      where: {
        customerId: userId,
        status: { in: ["AWAITING_PAYMENT", "CONFIRMED", "PENDING", "IN_PROGRESS"] },
      },
      orderBy: { travelDate: "asc" },
      select: {
        reference: true,
        status: true,
        total: true,
        amountPaid: true,
        amountRefunded: true,
        currency: true,
        travelDate: true,
        paymentDueAt: true,
        preferredPaymentMethod: true,
        productSnapshot: true,
      },
    }),
  ]);
  return {
    payments: payments.map((p) => ({ ...p, amount: p.amount.toFixed(2), reference: p.booking.reference })),
    balances: bookings
      .map((b) => ({
        reference: b.reference,
        status: b.status,
        title: ((b.productSnapshot ?? {}) as Snapshot).title ?? "",
        travelDate: dateOnly(b.travelDate),
        currency: b.currency,
        total: b.total.toFixed(2),
        paid: b.amountPaid.minus(b.amountRefunded).toFixed(2),
        due: b.total.minus(b.amountPaid.minus(b.amountRefunded)).toFixed(2),
        payKey: b.status === "PENDING" ? null : payToken(b.reference),
        paymentDueAt: b.paymentDueAt,
        method: b.preferredPaymentMethod,
      }))
      .filter((b) => !b.due.startsWith("-") && b.due !== "0.00"),
  };
}

/** Payment method names in the visitor's language (also for methods switched off since booking). */
export async function paymentMethodLabels(locale: Locale): Promise<Record<string, string>> {
  const rows = await db.paymentMethod.findMany({ select: { code: true, translations: true } });
  return Object.fromEntries(
    rows.flatMap((m) => {
      const label = localizedField(m.translations, locale, "label");
      return label ? [[m.code, label]] : [];
    }),
  );
}
