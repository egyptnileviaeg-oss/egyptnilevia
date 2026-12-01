import "server-only";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { localizedField } from "@/server/modules/booking/catalog";
import { sendBookingEmail } from "@/server/modules/booking/service";
import { getBookingSettings } from "@/server/modules/booking/settings";
import { asLocale, layout, text } from "@/server/modules/email/templates";
import {
  METHOD_FALLBACK,
  renderPaymentEmail,
  type PaymentEmailKind,
} from "@/server/modules/email/payment-templates";
import { queueEmail } from "@/server/modules/email/outbox";
import { notify } from "@/server/modules/customer/notifications";
import { payUrl } from "./token";

/** Tells the traveller about a payment or refund; failures are logged, never thrown (the outbox retries). */
export async function sendPaymentEmail(
  kind: PaymentEmailKind,
  input: { bookingId: string; amount: string; method: string; note?: string | null },
) {
  try {
    const b = await db.booking.findUnique({
      where: { id: input.bookingId },
      select: {
        id: true,
        reference: true,
        locale: true,
        contactEmail: true,
        currency: true,
        total: true,
        amountPaid: true,
        amountRefunded: true,
        customerId: true,
      },
    });
    if (!b) return;
    const method = await db.paymentMethod.findUnique({
      where: { code: input.method as never },
      select: { translations: true },
    });
    const label =
      localizedField(method?.translations, asLocale(b.locale), "label") ??
      METHOD_FALLBACK[input.method] ??
      input.method;
    const balance = Math.max(0, Number(b.total) - (Number(b.amountPaid) - Number(b.amountRefunded))).toFixed(
      2,
    );
    await queueEmail({
      to: b.contactEmail,
      templateKey: `payment.${kind}`,
      bookingId: b.id,
      ...renderPaymentEmail({
        kind,
        locale: b.locale,
        reference: b.reference,
        amount: input.amount,
        currency: b.currency,
        methodLabel: label,
        balance,
        note: input.note ?? null,
        url: payUrl(b.locale, b.reference),
      }),
    });
    if (b.customerId)
      await notify({
        userId: b.customerId,
        type: `payment.${kind}`,
        subject: b.reference,
        link: `/customer/bookings/${b.reference}`,
      });
  } catch (e) {
    console.error("payment email failed", e);
  }
}

/** After a payment confirmed a booking, the traveller also gets the usual confirmation email. */
export async function sendConfirmedEmail(bookingId: string) {
  await sendBookingEmail(bookingId, "confirmed").catch((e) => console.error(e));
}

/** English notice to the team when a traveller sends a transfer receipt to check. */
export async function notifyStaffProof(bookingId: string, reference: string, amount: string) {
  try {
    const { staffEmail } = await getBookingSettings();
    if (!staffEmail) return;
    const url = new URL(`/dashboard/payments/verification`, env().APP_URL).toString();
    const body = [
      `A traveller sent payment details for booking ${reference} (USD ${amount}).`,
      "Check the receipt and approve or reject it in the dashboard.",
    ];
    await queueEmail({
      to: staffEmail,
      templateKey: "payment.staff_proof",
      bookingId,
      locale: "en",
      subject: `Payment to check for booking ${reference}`,
      html: layout(asLocale("en"), body, { label: "Open payment verification", url }, ["Egypt Nilevia"]),
      text: text(body, url, ["Egypt Nilevia"]),
    });
  } catch (e) {
    console.error("staff payment notice failed", e);
  }
}
