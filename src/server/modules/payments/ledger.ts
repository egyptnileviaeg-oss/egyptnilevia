import "server-only";
import type { Tx } from "@/server/db";
import { confirmPaidInTx, markRefundedInTx } from "@/server/modules/booking/lifecycle";
import { deriveLedger, type Ledger } from "./ledger-rules";

export { deriveLedger, type Ledger } from "./ledger-rules";

/**
 * Recomputes a booking's paid and refunded amounts and payment status from its records, inside the
 * caller's transaction. A booking waiting for payment is confirmed once enough is paid; a cancelled
 * booking whose money is fully returned becomes REFUNDED.
 */
export async function applyLedger(
  tx: Tx,
  bookingId: string,
  actorId: string | null,
  now = new Date(),
): Promise<Ledger & { confirmed: boolean }> {
  // Lock the booking row so two payments arriving together are summed one after the other.
  await tx.$executeRaw`SELECT id FROM booking WHERE id = ${bookingId} FOR UPDATE`;
  const b = await tx.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: {
      total: true,
      depositDue: true,
      status: true,
      payments: { select: { status: true, amountInBookingCurrency: true } },
      refunds: { select: { status: true, amount: true } },
    },
  });
  const ledger = deriveLedger({
    total: b.total,
    depositDue: b.depositDue,
    payments: b.payments.map((p) => ({ status: p.status, amount: p.amountInBookingCurrency })),
    refunds: b.refunds,
  });
  await tx.booking.update({
    where: { id: bookingId },
    data: {
      amountPaid: ledger.amountPaid,
      amountRefunded: ledger.amountRefunded,
      paymentStatus: ledger.paymentStatus,
    },
  });
  let confirmed = false;
  if (b.status === "AWAITING_PAYMENT" && ledger.enoughToConfirm)
    confirmed = await confirmPaidInTx(tx, bookingId, now);
  if (b.status === "CANCELLED" && ledger.paymentStatus === "REFUNDED")
    await markRefundedInTx(tx, bookingId, actorId);
  return { ...ledger, confirmed };
}
