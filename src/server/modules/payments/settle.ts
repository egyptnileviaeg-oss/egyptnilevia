import "server-only";
import { db } from "@/server/db";
import { applyLedger } from "./ledger";
import { sendConfirmedEmail, sendPaymentEmail } from "./notify";
import {
  captureOf,
  captureOrder,
  getOrder,
  PayPalError,
  type PayPalCapture,
  type PayPalOrder,
} from "./paypal";

export type SettleResult = "paid" | "pending" | "failed" | "unknown";

/**
 * Records what PayPal says about a capture. Only a COMPLETED capture counts as money received; the
 * update is conditional so the return page and the webhook can both arrive without counting twice.
 */
export async function recordCapture(
  paymentId: string,
  capture: PayPalCapture | null,
  raw: unknown,
): Promise<SettleResult> {
  if (!capture) return "pending";
  if (capture.status === "COMPLETED") {
    const outcome = await db.$transaction(async (tx) => {
      const amount = capture.amount.value;
      const n = await tx.payment.updateMany({
        where: { id: paymentId, status: { not: "COMPLETED" } },
        data: {
          status: "COMPLETED",
          providerCaptureId: capture.id,
          amount,
          amountInBookingCurrency: amount,
          currency: capture.amount.currency_code,
          paidAt: new Date(),
          raw: raw as object,
        },
      });
      if (n.count !== 1) return null;
      const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, select: { bookingId: true } });
      const ledger = await applyLedger(tx, p.bookingId, null);
      return { bookingId: p.bookingId, amount, confirmed: ledger.confirmed };
    });
    if (outcome) {
      await sendPaymentEmail("paid", {
        bookingId: outcome.bookingId,
        amount: outcome.amount,
        method: "PAYPAL",
      });
      if (outcome.confirmed) await sendConfirmedEmail(outcome.bookingId);
    }
    return "paid";
  }
  if (capture.status === "PENDING") {
    // PayPal holds some payments for review; the booking stays open and the webhook completes it.
    await db.payment.updateMany({
      where: { id: paymentId, status: "CREATED" },
      data: { status: "PENDING_VERIFICATION", providerCaptureId: capture.id, raw: raw as object },
    });
    return "pending";
  }
  await db.payment.updateMany({
    where: { id: paymentId, status: { in: ["CREATED", "PENDING_VERIFICATION"] } },
    data: { status: "FAILED", raw: raw as object },
  });
  return "failed";
}

/** Captures an approved order (from the return page or the CHECKOUT.ORDER.APPROVED webhook). */
export async function settlePayPalOrder(orderId: string): Promise<SettleResult> {
  const payment = await db.payment.findFirst({
    where: { providerOrderId: orderId, method: "PAYPAL" },
    select: { id: true, status: true },
  });
  if (!payment) return "unknown";
  if (payment.status === "COMPLETED") return "paid";
  if (payment.status === "FAILED" || payment.status === "REJECTED") return "failed";
  let order: PayPalOrder;
  try {
    order = await captureOrder(orderId, `capture-${payment.id}`);
  } catch (e) {
    if (!(e instanceof PayPalError)) throw e;
    if (e.issue === "ORDER_ALREADY_CAPTURED") order = await getOrder(orderId);
    else if (e.status === 422) {
      // Declined card or other payer problem: the traveller can try again from the pay page.
      await db.payment.updateMany({
        where: { id: payment.id, status: "CREATED" },
        data: { status: "FAILED" },
      });
      return "failed";
    } else throw e;
  }
  return recordCapture(payment.id, captureOf(order), order);
}
