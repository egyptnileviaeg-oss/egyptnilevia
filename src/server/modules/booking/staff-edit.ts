import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { bookingWhere, type BookingFilter } from "./staff";
import { dateOnly } from "./time";

/**
 * Staff changes to a booking that do not touch the price or the places (Phase 6): who handles it,
 * contact details, pickup and traveller names. Money and seats only change through confirm/cancel.
 */
export class BookingEditError extends Error {}

const OPEN = ["PENDING", "AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"];

export async function assignBooking(actor: StaffActor, bookingId: string, staffId: string | null) {
  authorize(actor, "booking:edit");
  const b = await db.booking.findUnique({ where: { id: bookingId }, select: { assignedStaffId: true } });
  if (!b) throw new BookingEditError("This booking no longer exists.");
  if (staffId) {
    const ok = await db.staffProfile.count({
      where: { userId: staffId, suspendedAt: null, user: { status: "ACTIVE" } },
    });
    if (!ok) throw new BookingEditError("Choose an active staff member.");
  }
  await db.$transaction(async (tx) => {
    await tx.booking.update({ where: { id: bookingId }, data: { assignedStaffId: staffId } });
    await tx.bookingEvent.create({
      data: { bookingId, actorId: actor.userId, type: "assigned", data: { to: staffId } },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "booking.assign",
        entityType: "booking",
        entityId: bookingId,
        before: { assignedStaffId: b.assignedStaffId },
        after: { assignedStaffId: staffId },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

const detailsSchema = z.object({
  contactName: z.string().trim().min(2, "Enter the contact's name").max(120),
  contactPhone: z.string().trim().min(6, "Enter a phone number").max(40),
  contactCountry: z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    z
      .string()
      .regex(/^[A-Z]{2}$/, "Use a two-letter country code")
      .nullable(),
  ),
  pickupPointId: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().max(32).nullable()),
  pickupDetails: z.string().trim().max(500).default(""),
  customerNotes: z.string().trim().max(2000).default(""),
  travellers: z
    .array(
      z.object({
        id: z.string().max(32),
        fullName: z.string().trim().min(2, "Every traveller needs a full name").max(160),
      }),
    )
    .max(50),
});

export async function updateBookingDetails(actor: StaffActor, bookingId: string, raw: unknown) {
  authorize(actor, "booking:edit");
  const input = detailsSchema.parse(raw);
  const b = await db.booking.findUnique({
    where: { id: bookingId },
    include: { travellers: { select: { id: true, fullName: true } } },
  });
  if (!b) throw new BookingEditError("This booking no longer exists.");
  if (!OPEN.includes(b.status)) throw new BookingEditError("Only open bookings can be changed.");
  if (
    input.pickupPointId &&
    !(await db.pickupPoint.count({ where: { id: input.pickupPointId, productId: b.productId } }))
  )
    throw new BookingEditError("Choose a pickup point of this product.");
  const known = new Set(b.travellers.map((t) => t.id));
  if (input.travellers.some((t) => !known.has(t.id)))
    throw new BookingEditError("A traveller does not belong to this booking.");
  const changed = (
    [
      ["contactName", b.contactName, input.contactName],
      ["contactPhone", b.contactPhone ?? "", input.contactPhone],
      ["contactCountry", b.contactCountry ?? null, input.contactCountry],
      ["pickupPointId", b.pickupPointId ?? null, input.pickupPointId],
      ["pickupDetails", b.pickupDetails ?? "", input.pickupDetails],
      ["customerNotes", b.customerNotes ?? "", input.customerNotes],
    ] as const
  )
    .filter(([, a, c]) => a !== c)
    .map(([k]) => k as string);
  const renamed = input.travellers.filter(
    (t) => b.travellers.find((x) => x.id === t.id)?.fullName !== t.fullName,
  );
  if (renamed.length) changed.push("travellers");
  if (!changed.length) return { changed };
  await db.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: bookingId },
      data: {
        contactName: input.contactName,
        contactPhone: input.contactPhone,
        contactCountry: input.contactCountry,
        pickupPointId: input.pickupPointId,
        pickupDetails: input.pickupDetails || null,
        customerNotes: input.customerNotes || null,
      },
    });
    for (const t of renamed)
      await tx.bookingTraveller.update({ where: { id: t.id }, data: { fullName: t.fullName } });
    await tx.bookingEvent.create({
      data: { bookingId, actorId: actor.userId, type: "edited", data: { fields: changed } },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "booking.edit",
        entityType: "booking",
        entityId: bookingId,
        after: { fields: changed },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
  return { changed };
}

/** A CSV cell that spreadsheet programs will not run as a formula. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

const EXPORT_LIMIT = 10_000;

/** Bookings matching the list filters as CSV (up to 10,000 rows). Audited. */
export async function exportBookingsCsv(actor: StaffActor, filter: BookingFilter) {
  authorize(actor, "booking:export");
  const rows = await db.booking.findMany({
    where: bookingWhere(actor, filter),
    orderBy: { createdAt: "desc" },
    take: EXPORT_LIMIT,
    select: {
      reference: true,
      status: true,
      paymentStatus: true,
      createdAt: true,
      travelDate: true,
      productSnapshot: true,
      seats: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
      contactCountry: true,
      locale: true,
      source: true,
      currency: true,
      subtotal: true,
      discountTotal: true,
      total: true,
      amountPaid: true,
      amountRefunded: true,
      pickupPoint: { select: { name: true } },
    },
  });
  await audit({
    actorId: actor.userId,
    action: "booking.export",
    entityType: "booking",
    entityId: "list",
    after: { rows: rows.length, filter },
    ipAddress: actor.ipAddress,
  });
  return toCsv(
    [
      "Reference",
      "Status",
      "Payment",
      "Booked at (UTC)",
      "Travel date",
      "Start time",
      "Product code",
      "Product",
      "Travellers",
      "Contact",
      "Email",
      "Phone",
      "Country",
      "Language",
      "Source",
      "Currency",
      "Subtotal",
      "Discount",
      "Total",
      "Paid",
      "Refunded",
      "Pickup",
    ],
    rows.map((r) => {
      const snap = (r.productSnapshot ?? {}) as { code?: string; title?: string; startTime?: string | null };
      return [
        r.reference,
        r.status,
        r.paymentStatus,
        r.createdAt.toISOString(),
        dateOnly(r.travelDate),
        snap.startTime ?? "",
        snap.code ?? "",
        snap.title ?? "",
        r.seats,
        r.contactName,
        r.contactEmail,
        r.contactPhone ?? "",
        r.contactCountry ?? "",
        r.locale,
        r.source,
        r.currency,
        r.subtotal.toFixed(2),
        r.discountTotal.toFixed(2),
        r.total.toFixed(2),
        r.amountPaid.toFixed(2),
        r.amountRefunded.toFixed(2),
        r.pickupPoint?.name ?? "",
      ];
    }),
  );
}
