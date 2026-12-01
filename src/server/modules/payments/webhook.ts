import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { applyLedger } from "./ledger";
import { sendPaymentEmail } from "./notify";
import type { PayPalCapture } from "./paypal";
import { recordCapture, settlePayPalOrder } from "./settle";

/**
 * PayPal webhooks (verified by the route before this runs). Each event id is stored once in
 * `webhook_event`; a repeat delivery of a processed event does nothing. Handled events:
 * CHECKOUT.ORDER.APPROVED (capture when the traveller never came back), PAYMENT.CAPTURE.COMPLETED /
 * PENDING / DENIED / DECLINED, PAYMENT.CAPTURE.REFUNDED and PAYMENT.CAPTURE.REVERSED.
 */
type PayPalEvent = {
  id: string;
  event_type: string;
  resource: Record<string, unknown> & {
    id?: string;
    status?: string;
    amount?: { value: string; currency_code: string };
    supplementary_data?: { related_ids?: { order_id?: string } };
    links?: { rel: string; href: string }[];
  };
};

export async function handlePayPalEvent(event: PayPalEvent): Promise<"processed" | "duplicate" | "ignored"> {
  try {
    await db.webhookEvent.create({
      data: { id: event.id, provider: "paypal", type: event.event_type, payload: event as object },
    });
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    const seen = await db.webhookEvent.findUnique({ where: { id: event.id }, select: { processedAt: true } });
    if (seen?.processedAt) return "duplicate";
  }
  try {
    const handled = await process(event);
    await db.webhookEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date(), error: handled ? null : "ignored" },
    });
    return handled ? "processed" : "ignored";
  } catch (e) {
    await db.webhookEvent.update({ where: { id: event.id }, data: { error: String(e).slice(0, 2000) } });
    throw e;
  }
}

async function findPayment(r: PayPalEvent["resource"]) {
  const orderId = r.supplementary_data?.related_ids?.order_id;
  return db.payment.findFirst({
    where: {
      method: "PAYPAL",
      OR: [
        ...(r.id ? [{ providerCaptureId: r.id }] : []),
        ...(orderId ? [{ providerOrderId: orderId }] : []),
      ],
    },
    select: { id: true, bookingId: true, currency: true },
  });
}

async function process(event: PayPalEvent): Promise<boolean> {
  const r = event.resource;
  switch (event.event_type) {
    case "CHECKOUT.ORDER.APPROVED":
      return r.id ? (await settlePayPalOrder(r.id)) !== "unknown" : false;
    case "PAYMENT.CAPTURE.COMPLETED":
    case "PAYMENT.CAPTURE.PENDING":
    case "PAYMENT.CAPTURE.DENIED":
    case "PAYMENT.CAPTURE.DECLINED": {
      const p = await findPayment(r);
      if (!p || !r.id || !r.amount) return false;
      await recordCapture(
        p.id,
        { id: r.id, status: event.event_type.split(".").pop()!, amount: r.amount } as PayPalCapture,
        event,
      );
      return true;
    }
    case "PAYMENT.CAPTURE.REFUNDED":
    case "PAYMENT.CAPTURE.REVERSED": {
      if (!r.id || !r.amount) return false;
      const existing = await db.refund.findUnique({ where: { providerRefundId: r.id } });
      if (existing) {
        if (existing.status === "COMPLETED") return true;
        await db.$transaction(async (tx) => {
          await tx.refund.update({
            where: { id: existing.id },
            data: { status: "COMPLETED", processedAt: new Date() },
          });
          await applyLedger(tx, existing.bookingId, null);
        });
        const p = await db.payment.findUnique({
          where: { id: existing.paymentId },
          select: { method: true },
        });
        await sendPaymentEmail("refunded", {
          bookingId: existing.bookingId,
          amount: existing.amount.toFixed(2),
          method: p?.method ?? "PAYPAL",
        });
        return true;
      }
      // Refunded or reversed directly in PayPal: find the capture from the event's "up" link.
      const captureId = r.links?.find((l) => l.rel === "up")?.href.match(/captures\/([^/?]+)/)?.[1];
      const payment = captureId
        ? await db.payment.findFirst({
            where: { providerCaptureId: captureId },
            select: { id: true, bookingId: true, currency: true },
          })
        : null;
      if (!payment) return false;
      await db.$transaction(async (tx) => {
        await tx.refund.create({
          data: {
            paymentId: payment.id,
            bookingId: payment.bookingId,
            amount: r.amount!.value,
            currency: r.amount!.currency_code,
            reason:
              event.event_type === "PAYMENT.CAPTURE.REVERSED"
                ? "Reversed by PayPal (dispute or chargeback)."
                : "Refunded in the PayPal account.",
            status: "COMPLETED",
            providerRefundId: r.id,
            processedAt: new Date(),
          },
        });
        await applyLedger(tx, payment.bookingId, null);
        await tx.bookingEvent.create({
          data: {
            bookingId: payment.bookingId,
            type: "refund",
            data: { source: "paypal", amount: r.amount!.value },
          },
        });
      });
      if (event.event_type === "PAYMENT.CAPTURE.REFUNDED")
        await sendPaymentEmail("refunded", {
          bookingId: payment.bookingId,
          amount: r.amount.value,
          method: "PAYPAL",
        });
      return true;
    }
    default:
      return false;
  }
}
