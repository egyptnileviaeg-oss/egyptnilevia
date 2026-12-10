import "server-only";
import { Decimal } from "@prisma/client/runtime/index-browser";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { localizedField } from "@/server/modules/booking/catalog";
import { putFile } from "@/server/modules/media/storage";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { clientIp } from "@/server/modules/security/request";
import { deriveLedger } from "./ledger-rules";
import { notifyStaffProof, sendPaymentEmail } from "./notify";
import { createOrder, PayPalError, paypalConfigured } from "./paypal";
import { checkPayToken, payToken } from "./token";

/**
 * The traveller's pay page (D-054): what is owed, online payment with PayPal, and the manual methods
 * (transfer details, then a receipt or transaction number sent for the team to check). Amounts are
 * always worked out here; the browser only chooses between paying the deposit or the balance.
 */
const PAYABLE = ["AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"];
const MANUAL = ["BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH"] as const;

export type PayChoice = "deposit" | "balance";
export type PayView = NonNullable<Awaited<ReturnType<typeof getPayView>>>;

async function loadBooking(reference: string) {
  return db.booking.findUnique({
    where: { reference },
    select: {
      id: true,
      reference: true,
      status: true,
      locale: true,
      currency: true,
      total: true,
      depositDue: true,
      travelDate: true,
      paymentDueAt: true,
      productSnapshot: true,
      contactName: true,
      payments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          method: true,
          status: true,
          amount: true,
          amountInBookingCurrency: true,
          currency: true,
          paidAt: true,
          createdAt: true,
          customerReference: true,
          providerCaptureId: true,
        },
      },
      refunds: {
        orderBy: { createdAt: "asc" },
        select: { id: true, status: true, amount: true, currency: true, processedAt: true, createdAt: true },
      },
    },
  });
}
type Loaded = NonNullable<Awaited<ReturnType<typeof loadBooking>>>;

function amounts(b: Loaded) {
  const ledger = deriveLedger({
    total: b.total,
    depositDue: b.depositDue,
    payments: b.payments.map((p) => ({ status: p.status, amount: p.amountInBookingCurrency })),
    refunds: b.refunds,
  });
  const pending = b.payments
    .filter((p) => p.status === "PENDING_VERIFICATION")
    .reduce((s, p) => s.plus(p.amountInBookingCurrency.toString()), new Decimal(0));
  const due = Decimal.max(new Decimal(ledger.balance).minus(pending), 0);
  const payable = PAYABLE.includes(b.status) && due.gt(0);
  const deposit =
    payable &&
    b.depositDue &&
    new Decimal(ledger.net).lte(0) &&
    pending.lte(0) &&
    new Decimal(b.depositDue.toString()).lt(due)
      ? new Decimal(b.depositDue.toString()).toFixed(2)
      : null;
  return { ledger, pending: pending.toFixed(2), due: due.toFixed(2), payable, deposit };
}

function amountFor(a: ReturnType<typeof amounts>, choice: PayChoice, allowsDeposit: boolean): string | null {
  if (!a.payable) return null;
  if (choice === "deposit") return allowsDeposit ? a.deposit : null;
  return a.due;
}

export async function getPayView(reference: string, token: unknown, locale: Locale) {
  const ref = reference.toUpperCase();
  if (!checkPayToken(ref, token)) return null;
  const b = await loadBooking(ref);
  if (!b) return null;
  const a = amounts(b);
  const methods = await db.paymentMethod.findMany({
    where: { enabled: true },
    orderBy: { sortOrder: "asc" },
  });
  const label = (code: string) =>
    localizedField(methods.find((m) => m.code === code)?.translations, locale, "label") ?? null;
  const paypalOn = await paypalConfigured();
  const usable = methods.flatMap((m) => {
    if (m.code === "PAYPAL" && !paypalOn) return [];
    const name = localizedField(m.translations, locale, "label") ?? (m.code === "PAYPAL" ? "PayPal" : null);
    if (!name) return [];
    return [
      {
        code: m.code,
        label: name,
        instructions: localizedField(m.translations, locale, "instructions") ?? "",
        allowsDeposit: m.allowsDeposit,
      },
    ];
  });
  const snap = (b.productSnapshot ?? {}) as { title?: string };
  return {
    reference: b.reference,
    token: payToken(b.reference),
    title: snap.title ?? "",
    contactName: b.contactName,
    status: b.status,
    travelDate: b.travelDate.toISOString().slice(0, 10),
    paymentDueAt: b.status === "AWAITING_PAYMENT" ? b.paymentDueAt : null,
    currency: b.currency,
    total: b.total.toFixed(2),
    paid: a.ledger.net,
    refunded: a.ledger.amountRefunded,
    balance: a.ledger.balance,
    pending: a.pending,
    due: a.due,
    deposit: a.deposit,
    payable: a.payable,
    methods: a.payable ? usable : [],
    payments: b.payments
      .filter((p) => p.status !== "CREATED" && p.status !== "VOIDED")
      .map((p) => ({
        id: p.id,
        method: label(p.method) ?? p.method,
        status: p.status,
        amount: p.amount.toFixed(2),
        currency: p.currency,
        date: p.paidAt ?? p.createdAt,
        reference: p.providerCaptureId ?? p.customerReference,
      })),
    refunds: b.refunds.map((r) => ({
      id: r.id,
      status: r.status,
      amount: r.amount.toFixed(2),
      currency: r.currency,
      date: r.processedAt ?? r.createdAt,
    })),
  };
}

export type StartError = "notFound" | "notPayable" | "unavailable" | "tooManyRequests" | "failed";

/** Creates a PayPal order for the deposit or the balance and returns PayPal's approval page. */
export async function startPayPal(
  reference: string,
  token: unknown,
  choice: PayChoice,
  locale: Locale,
  headers: Headers,
  via: "paypal" | "card" = "paypal",
): Promise<{ ok: true; url: string } | { ok: false; error: StartError }> {
  const ref = reference.toUpperCase();
  if (!checkPayToken(ref, token)) return { ok: false, error: "notFound" };
  if (!(await consumeAll([`pay:ip:${clientIp(headers)}`, `pay:ref:${ref}`], RATE_LIMITS.payment)))
    return { ok: false, error: "tooManyRequests" };
  const b = await loadBooking(ref);
  if (!b) return { ok: false, error: "notFound" };
  const method = await db.paymentMethod.findFirst({ where: { code: "PAYPAL", enabled: true } });
  if (!method || !(await paypalConfigured())) return { ok: false, error: "unavailable" };
  const amount = amountFor(amounts(b), choice, method.allowsDeposit);
  if (!amount) return { ok: false, error: "notPayable" };
  const payment = await db.payment.create({
    data: {
      bookingId: b.id,
      method: "PAYPAL",
      status: "CREATED",
      amount,
      amountInBookingCurrency: amount,
      currency: b.currency,
    },
  });
  const app = env().APP_URL;
  const back = new URL(`/${locale}/pay/${ref}`, app);
  back.searchParams.set("k", payToken(ref));
  const cancel = new URL(back);
  cancel.searchParams.set("result", "cancelled");
  const ret = new URL("/api/payments/paypal/return", app);
  ret.searchParams.set("ref", ref);
  ret.searchParams.set("k", payToken(ref));
  ret.searchParams.set("lang", locale);
  try {
    const snap = (b.productSnapshot ?? {}) as { title?: string };
    const order = await createOrder({
      amount,
      currency: b.currency,
      reference: ref,
      description: `${ref} ${snap.title ?? ""}`.trim(),
      returnUrl: ret.toString(),
      cancelUrl: cancel.toString(),
      locale,
      requestId: `order-${payment.id}`,
      via,
    });
    await db.payment.update({ where: { id: payment.id }, data: { providerOrderId: order.id } });
    // Earlier unfinished attempts are no longer offered; a late capture of one is still recorded.
    await db.payment.updateMany({
      where: { bookingId: b.id, method: "PAYPAL", status: "CREATED", id: { not: payment.id } },
      data: { status: "VOIDED" },
    });
    return { ok: true, url: order.approveUrl };
  } catch (e) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    if (e instanceof PayPalError) {
      console.error("PayPal order failed", e.status, e.message);
      return { ok: false, error: "failed" };
    }
    throw e;
  }
}

// ───────────── Manual payments with proof ─────────────

const PROOF_TYPES: { ext: string; mime: string; test: (b: Buffer) => boolean }[] = [
  { ext: "jpg", mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    ext: "png",
    mime: "image/png",
    test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    ext: "webp",
    mime: "image/webp",
    test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
  },
  { ext: "pdf", mime: "application/pdf", test: (b) => b.subarray(0, 5).toString() === "%PDF-" },
];
export const proofMime = (key: string) => PROOF_TYPES.find((t) => key.endsWith(`.${t.ext}`))?.mime ?? null;

const manualSchema = z.object({
  method: z.enum(MANUAL),
  choice: z.enum(["deposit", "balance"]),
  customerReference: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => v || null),
});

export type ManualError = StartError | "invalid" | "proofMissing" | "proofType" | "proofSize";

/** The traveller tells us about a transfer: a receipt (photo or PDF) and/or the transaction number. */
export async function submitManualPayment(
  reference: string,
  token: unknown,
  raw: unknown,
  proof: File | null,
  headers: Headers,
): Promise<{ ok: true } | { ok: false; error: ManualError }> {
  const ref = reference.toUpperCase();
  if (!checkPayToken(ref, token)) return { ok: false, error: "notFound" };
  const parsed = manualSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const file = proof && proof.size > 0 ? proof : null;
  if (!file && !parsed.data.customerReference) return { ok: false, error: "proofMissing" };
  if (file && file.size > env().PAYMENT_PROOF_MAX_MB * 1024 * 1024) return { ok: false, error: "proofSize" };
  if (!(await consumeAll([`pay:ip:${clientIp(headers)}`, `pay:ref:${ref}`], RATE_LIMITS.payment)))
    return { ok: false, error: "tooManyRequests" };
  const bytes = file ? Buffer.from(await file.arrayBuffer()) : null;
  const type = bytes ? PROOF_TYPES.find((t) => t.test(bytes)) : null;
  if (bytes && !type) return { ok: false, error: "proofType" };
  const b = await loadBooking(ref);
  if (!b) return { ok: false, error: "notFound" };
  const method = await db.paymentMethod.findFirst({ where: { code: parsed.data.method, enabled: true } });
  if (!method) return { ok: false, error: "unavailable" };
  const amount = amountFor(amounts(b), parsed.data.choice, method.allowsDeposit);
  if (!amount) return { ok: false, error: "notPayable" };
  const payment = await db.payment.create({
    data: {
      bookingId: b.id,
      method: parsed.data.method,
      status: "PENDING_VERIFICATION",
      amount,
      amountInBookingCurrency: amount,
      currency: b.currency,
      customerReference: parsed.data.customerReference,
    },
  });
  if (bytes && type) {
    // Receipts are private: stored outside the public media paths and served only to staff.
    const name = `${payment.id}.${type.ext}`;
    await putFile(`proofs/${name}`, bytes);
    await db.payment.update({ where: { id: payment.id }, data: { proofAssetId: name } });
  }
  await db.bookingEvent.create({
    data: {
      bookingId: b.id,
      type: "payment_submitted",
      data: { paymentId: payment.id, method: parsed.data.method, amount },
    },
  });
  await sendPaymentEmail("received", { bookingId: b.id, amount, method: parsed.data.method });
  await notifyStaffProof(b.id, ref, amount);
  return { ok: true };
}
