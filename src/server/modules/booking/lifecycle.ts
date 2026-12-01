import "server-only";
import { z } from "zod";
import { db, type Tx } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { sendBookingEmail } from "./service";
import { getBookingSettings } from "./settings";
import { canTransition, type BookingStatus, type SeatState } from "./status";
import { addDays, cairoDate, dateOnly } from "./time";

/**
 * Status changes after a booking exists: staff confirmation and cancellation, and the scheduled job
 * that releases expired holds and moves bookings along as their dates pass. Every change is a
 * conditional update on the booking's current status, writes a BookingEvent, and adjusts the
 * departure's places in the same transaction.
 */

export type LifecycleError = "notFound" | "notAllowed" | "noSeats" | "changed" | "invalid";
export type LifecycleResult = { ok: true; status: BookingStatus } | { ok: false; error: LifecycleError };

class Failure extends Error {
  constructor(public readonly code: LifecycleError) {
    super(code);
  }
}

type BookingRow = {
  id: string;
  status: BookingStatus;
  seatState: SeatState;
  seats: number;
  departureId: string | null;
  total: { toString(): string };
};

async function load(tx: Tx, id: string): Promise<BookingRow> {
  const b = await tx.booking.findUnique({
    where: { id },
    select: { id: true, status: true, seatState: true, seats: true, departureId: true, total: true },
  });
  if (!b) throw new Failure("notFound");
  return { ...b, seatState: b.seatState as SeatState };
}

/** Moves the booking from the status it was read in; fails if someone else changed it meanwhile. */
async function move(tx: Tx, b: BookingRow, to: BookingStatus, data: Record<string, unknown>) {
  if (!canTransition(b.status, to)) throw new Failure("notAllowed");
  const n = await tx.booking.updateMany({
    where: { id: b.id, status: b.status, seatState: b.seatState },
    data: { status: to, ...data },
  });
  if (n.count !== 1) throw new Failure("changed");
}

async function event(
  tx: Tx,
  bookingId: string,
  actorId: string | null,
  type: string,
  data: Record<string, unknown>,
) {
  await tx.bookingEvent.create({ data: { bookingId, actorId, type, data: data as object } });
}

/** Gives the booking's places back to the departure. */
async function releaseSeats(tx: Tx, b: BookingRow, now: Date) {
  if (!b.departureId || b.seatState === "NONE") return;
  const n =
    b.seatState === "HELD"
      ? await tx.$executeRaw`UPDATE departure SET seatsHeld = seatsHeld - ${b.seats} WHERE id = ${b.departureId} AND seatsHeld >= ${b.seats}`
      : await tx.$executeRaw`UPDATE departure SET seatsReserved = seatsReserved - ${b.seats} WHERE id = ${b.departureId} AND seatsReserved >= ${b.seats}`;
  if (n !== 1)
    throw new Error(`Departure ${b.departureId} has fewer places taken than booking ${b.id} holds`);
  await tx.bookingHold.updateMany({
    where: { bookingId: b.id, releasedAt: null },
    data: { releasedAt: now },
  });
}

function wrap(fn: () => Promise<BookingStatus>): Promise<LifecycleResult> {
  return fn().then(
    (status) => ({ ok: true as const, status }),
    (e) => {
      if (e instanceof Failure) return { ok: false as const, error: e.code };
      throw e;
    },
  );
}

/**
 * Staff accept a booking. A request (PENDING) becomes CONFIRMED, or AWAITING_PAYMENT when prepayment is
 * required; held places become reserved. If the request's hold has expired, places are taken again and
 * the confirmation fails when the departure is full. Staff may also confirm an AWAITING_PAYMENT booking
 * (for example, payment agreed on site).
 */
export async function confirmBooking(
  actor: StaffActor,
  bookingId: string,
  now = new Date(),
): Promise<LifecycleResult> {
  authorize(actor, "booking:confirm");
  const settings = await getBookingSettings();
  const result = await wrap(() =>
    db.$transaction(async (tx) => {
      const b = await load(tx, bookingId);
      const to: BookingStatus =
        b.status === "PENDING" && settings.requirePrepayment && Number(b.total.toString()) > 0
          ? "AWAITING_PAYMENT"
          : "CONFIRMED";
      if (!canTransition(b.status, to)) throw new Failure("notAllowed");
      let seatState: SeatState = b.seatState;
      let paymentDueAt: Date | null = null;
      if (to === "AWAITING_PAYMENT") {
        paymentDueAt = new Date(now.getTime() + settings.paymentHoldHours * 3600_000);
        if (b.departureId) {
          if (b.seatState === "NONE") {
            const n = await tx.$executeRaw`
              UPDATE departure SET seatsHeld = seatsHeld + ${b.seats}
              WHERE id = ${b.departureId} AND seatsReserved + seatsHeld + ${b.seats} <= capacity`;
            if (n !== 1) throw new Failure("noSeats");
            await tx.bookingHold.create({
              data: { bookingId: b.id, departureId: b.departureId, seats: b.seats, expiresAt: paymentDueAt },
            });
            seatState = "HELD";
          } else {
            await tx.bookingHold.updateMany({
              where: { bookingId: b.id, releasedAt: null },
              data: { expiresAt: paymentDueAt },
            });
          }
        }
      } else if (b.departureId) {
        if (b.seatState === "HELD") {
          const n = await tx.$executeRaw`
            UPDATE departure SET seatsHeld = seatsHeld - ${b.seats}, seatsReserved = seatsReserved + ${b.seats}
            WHERE id = ${b.departureId} AND seatsHeld >= ${b.seats}`;
          if (n !== 1)
            throw new Error(`Departure ${b.departureId} is missing held places for booking ${b.id}`);
          await tx.bookingHold.updateMany({
            where: { bookingId: b.id, releasedAt: null },
            data: { releasedAt: now },
          });
        } else if (b.seatState === "NONE") {
          // Staff decide about the date, so the cut-off does not apply, but capacity always does.
          const n = await tx.$executeRaw`
            UPDATE departure SET seatsReserved = seatsReserved + ${b.seats}
            WHERE id = ${b.departureId} AND seatsReserved + seatsHeld + ${b.seats} <= capacity`;
          if (n !== 1) throw new Failure("noSeats");
        }
        seatState = "RESERVED";
      }
      await move(tx, b, to, {
        seatState,
        ...(to === "CONFIRMED" ? { confirmedAt: now, paymentDueAt: null } : { paymentDueAt }),
      });
      await event(tx, b.id, actor.userId, to === "CONFIRMED" ? "confirmed" : "accepted_awaiting_payment", {
        from: b.status,
        to,
      });
      await audit(
        {
          actorId: actor.userId,
          action: "booking.confirm",
          entityType: "booking",
          entityId: b.id,
          before: { status: b.status },
          after: { status: to },
          ipAddress: actor.ipAddress,
        },
        tx,
      );
      return to;
    }),
  );
  if (result.ok)
    await sendBookingEmail(bookingId, result.status === "CONFIRMED" ? "confirmed" : "awaiting").catch((e) =>
      console.error(e),
    );
  return result;
}

/**
 * A paid AWAITING_PAYMENT booking becomes CONFIRMED (Phase 9): held places become reserved and the
 * payment deadline is cleared. Called inside the payment's transaction; returns false when the
 * booking is not waiting for payment (nothing changes).
 */
export async function confirmPaidInTx(tx: Tx, bookingId: string, now: Date): Promise<boolean> {
  const b = await load(tx, bookingId);
  if (b.status !== "AWAITING_PAYMENT") return false;
  let seatState: SeatState = b.seatState;
  if (b.departureId && b.seatState === "HELD") {
    const n = await tx.$executeRaw`
      UPDATE departure SET seatsHeld = seatsHeld - ${b.seats}, seatsReserved = seatsReserved + ${b.seats}
      WHERE id = ${b.departureId} AND seatsHeld >= ${b.seats}`;
    if (n !== 1) throw new Error(`Departure ${b.departureId} is missing held places for booking ${b.id}`);
    await tx.bookingHold.updateMany({
      where: { bookingId: b.id, releasedAt: null },
      data: { releasedAt: now },
    });
    seatState = "RESERVED";
  }
  await move(tx, b, "CONFIRMED", { seatState, confirmedAt: now, paymentDueAt: null });
  await event(tx, b.id, null, "paid_confirmed", { from: b.status });
  return true;
}

/** A cancelled booking whose payments are fully refunded becomes REFUNDED. */
export async function markRefundedInTx(tx: Tx, bookingId: string, actorId: string | null): Promise<void> {
  const b = await load(tx, bookingId);
  if (b.status !== "CANCELLED") return;
  await move(tx, b, "REFUNDED", {});
  await event(tx, b.id, actorId, "refunded", { from: b.status });
}

const reasonSchema = z.string().trim().min(3).max(1000);

async function cancelInTx(
  tx: Tx,
  bookingId: string,
  actorId: string | null,
  reason: string,
  type: string,
  now: Date,
) {
  const b = await load(tx, bookingId);
  if (!canTransition(b.status, "CANCELLED")) throw new Failure("notAllowed");
  await releaseSeats(tx, b, now);
  await move(tx, b, "CANCELLED", {
    seatState: "NONE",
    cancelledAt: now,
    cancellationReason: reason,
    paymentDueAt: null,
  });
  // A coupon used by a cancelled booking can be used again.
  const redemption = await tx.couponRedemption.findUnique({ where: { bookingId: b.id } });
  if (redemption) {
    await tx.couponRedemption.delete({ where: { id: redemption.id } });
    await tx.$executeRaw`UPDATE coupon SET usedCount = usedCount - 1 WHERE id = ${redemption.couponId} AND usedCount > 0`;
  }
  await event(tx, b.id, actorId, type, { from: b.status, reason });
  return b;
}

/** Staff cancel a booking with a reason (kept internal; the traveller gets a neutral email). */
export async function cancelBooking(
  actor: StaffActor,
  bookingId: string,
  reasonRaw: unknown,
  now = new Date(),
): Promise<LifecycleResult> {
  authorize(actor, "booking:cancel");
  const reason = reasonSchema.safeParse(reasonRaw);
  if (!reason.success) return { ok: false, error: "invalid" };
  const result = await wrap(() =>
    db.$transaction(async (tx) => {
      const b = await cancelInTx(tx, bookingId, actor.userId, reason.data, "cancelled", now);
      await audit(
        {
          actorId: actor.userId,
          action: "booking.cancel",
          entityType: "booking",
          entityId: b.id,
          before: { status: b.status },
          after: { status: "CANCELLED", reason: reason.data },
          ipAddress: actor.ipAddress,
        },
        tx,
      );
      return "CANCELLED" as const;
    }),
  );
  if (result.ok) await sendBookingEmail(bookingId, "cancelled").catch((e) => console.error(e));
  return result;
}

export async function addBookingNote(actor: StaffActor, bookingId: string, bodyRaw: unknown) {
  authorize(actor, "booking:notes");
  const body = z.string().trim().min(1).max(5000).safeParse(bodyRaw);
  if (!body.success) return { ok: false as const, error: "invalid" as const };
  const exists = await db.booking.findUnique({ where: { id: bookingId }, select: { id: true } });
  if (!exists) return { ok: false as const, error: "notFound" as const };
  await db.$transaction(async (tx) => {
    await tx.bookingNote.create({
      data: { bookingId, authorId: actor.userId, body: body.data, internal: true },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "booking.add_note",
        entityType: "booking",
        entityId: bookingId,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
  return { ok: true as const };
}

// ───────────── Scheduled job (`/api/cron/bookings`) ─────────────

/**
 * 1. Requests whose hold expired give their places back and stay PENDING for staff.
 * 2. Unpaid bookings past their payment deadline are cancelled and the traveller is told.
 * 3. Confirmed bookings start on their travel date and complete after their last day (Cairo calendar).
 */
export async function runBookingJobs(now = new Date(), limit = 200) {
  const today = cairoDate(now);
  let holdsReleased = 0;
  let expired = 0;
  let started = 0;
  let completed = 0;

  const holds = await db.bookingHold.findMany({
    where: { releasedAt: null, expiresAt: { lt: now }, booking: { status: "PENDING" } },
    select: { bookingId: true },
    take: limit,
  });
  for (const { bookingId } of holds) {
    try {
      await db.$transaction(async (tx) => {
        const b = await load(tx, bookingId);
        if (b.status !== "PENDING" || b.seatState !== "HELD") return;
        await releaseSeats(tx, b, now);
        const n = await tx.booking.updateMany({
          where: { id: b.id, status: "PENDING", seatState: "HELD" },
          data: { seatState: "NONE" },
        });
        if (n.count !== 1) throw new Failure("changed");
        await event(tx, b.id, null, "hold_expired", {});
      });
      holdsReleased++;
    } catch (e) {
      if (!(e instanceof Failure)) throw e;
    }
  }

  const unpaid = await db.booking.findMany({
    // A payment the team is still checking keeps the booking open past its deadline.
    where: {
      status: "AWAITING_PAYMENT",
      paymentDueAt: { lt: now },
      payments: { none: { status: "PENDING_VERIFICATION" } },
    },
    select: { id: true },
    take: limit,
  });
  for (const { id } of unpaid) {
    try {
      await db.$transaction((tx) =>
        cancelInTx(tx, id, null, "Payment not received by the deadline.", "payment_expired", now),
      );
      expired++;
      await sendBookingEmail(id, "cancelled").catch((e) => console.error(e));
    } catch (e) {
      if (!(e instanceof Failure)) throw e;
    }
  }

  const due = await db.booking.findMany({
    where: {
      status: { in: ["CONFIRMED", "IN_PROGRESS"] },
      travelDate: { lte: new Date(`${today}T00:00:00Z`) },
    },
    select: { id: true, status: true, travelDate: true, product: { select: { durationDays: true } } },
    take: limit,
  });
  for (const b of due) {
    const lastDay = addDays(dateOnly(b.travelDate), Math.max(1, b.product.durationDays ?? 1) - 1);
    const to: BookingStatus = lastDay < today ? "COMPLETED" : "IN_PROGRESS";
    if (to === b.status) continue;
    try {
      await db.$transaction(async (tx) => {
        const row = await load(tx, b.id);
        await move(tx, row, to, {});
        await event(tx, b.id, null, to === "COMPLETED" ? "completed" : "started", { from: row.status });
      });
      if (to === "COMPLETED") completed++;
      else started++;
    } catch (e) {
      if (!(e instanceof Failure)) throw e;
    }
  }
  return { holdsReleased, expired, started, completed };
}
