import "server-only";
import { Decimal } from "@prisma/client/runtime/index-browser";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { cairoDate, cairoToUtc } from "@/server/modules/booking/time";
import { readStoredFile } from "@/server/modules/media/storage";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { proofMime } from "./customer";
import { applyLedger, deriveLedger } from "./ledger";
import { sendConfirmedEmail, sendPaymentEmail } from "./notify";
import { PayPalError, refundCapture } from "./paypal";

/** Dashboard side of payments (Phase 9): checking transfers, recording payments, refunds and reports. */
export class PaymentError extends Error {}

export const METHOD_LABEL: Record<string, string> = {
  PAYPAL: "PayPal",
  BANK_TRANSFER: "Bank transfer",
  INSTAPAY: "InstaPay",
  VODAFONE_CASH: "Vodafone Cash",
  CASH_ON_SITE: "Cash on site",
};
export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  CREATED: "Started, not paid",
  PENDING_VERIFICATION: "To check",
  COMPLETED: "Received",
  REJECTED: "Rejected",
  FAILED: "Failed",
  VOIDED: "Abandoned",
};
export const REFUND_STATUS_LABEL: Record<string, string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved",
  PROCESSING: "Processing at PayPal",
  COMPLETED: "Refunded",
  REJECTED: "Rejected",
};
export const PAYMENT_METHODS = [
  "PAYPAL",
  "BANK_TRANSFER",
  "INSTAPAY",
  "VODAFONE_CASH",
  "CASH_ON_SITE",
] as const;

const bookingSelect = {
  select: { id: true, reference: true, contactName: true, currency: true, status: true },
} as const;
const money = (v: { toString(): string }) => new Decimal(v.toString()).toFixed(2);

export async function paymentOverview(actor: StaffActor, now = new Date()) {
  authorize(actor, "payment:view");
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [toCheck, received, refunded, outstanding, recent] = await Promise.all([
    db.payment.aggregate({
      where: { status: "PENDING_VERIFICATION" },
      _count: true,
      _sum: { amountInBookingCurrency: true },
    }),
    db.payment.aggregate({
      where: { status: "COMPLETED", paidAt: { gte: monthStart } },
      _count: true,
      _sum: { amountInBookingCurrency: true },
    }),
    db.refund.aggregate({
      where: { status: "COMPLETED", processedAt: { gte: monthStart } },
      _count: true,
      _sum: { amount: true },
    }),
    listOutstanding(actor),
    db.payment.findMany({
      where: { status: { notIn: ["CREATED", "VOIDED"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        method: true,
        status: true,
        amount: true,
        currency: true,
        paidAt: true,
        createdAt: true,
        booking: bookingSelect,
      },
    }),
  ]);
  return {
    toCheck: { count: toCheck._count, sum: money(toCheck._sum.amountInBookingCurrency ?? 0) },
    receivedThisMonth: { count: received._count, sum: money(received._sum.amountInBookingCurrency ?? 0) },
    refundedThisMonth: { count: refunded._count, sum: money(refunded._sum.amount ?? 0) },
    outstanding: {
      count: outstanding.owed.length,
      sum: outstanding.owed.reduce((s, r) => s.plus(r.balance), new Decimal(0)).toFixed(2),
    },
    toReturn: outstanding.toReturn.length,
    recent: recent.map((p) => ({ ...p, amount: money(p.amount) })),
  };
}

const listSchema = z.object({
  status: z.enum(["CREATED", "PENDING_VERIFICATION", "COMPLETED", "REJECTED", "FAILED", "VOIDED"]).optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export async function listPayments(actor: StaffActor, raw: unknown) {
  authorize(actor, "payment:view");
  const f = listSchema.parse(raw);
  const where: Prisma.PaymentWhereInput = {
    ...(f.status ? { status: f.status } : { status: { notIn: ["CREATED", "VOIDED"] } }),
    ...(f.method ? { method: f.method } : {}),
    ...(f.q
      ? {
          OR: [
            { booking: { reference: { contains: f.q.toUpperCase() } } },
            { booking: { contactName: { contains: f.q } } },
            { customerReference: { contains: f.q } },
            { providerCaptureId: { contains: f.q } },
          ],
        }
      : {}),
  };
  const size = 50;
  const [rows, total] = await Promise.all([
    db.payment.findMany({
      where,
      orderBy: { createdAt: f.status === "PENDING_VERIFICATION" ? "asc" : "desc" },
      skip: (f.page - 1) * size,
      take: size,
      select: {
        id: true,
        method: true,
        status: true,
        amount: true,
        currency: true,
        paidAt: true,
        createdAt: true,
        customerReference: true,
        providerCaptureId: true,
        proofAssetId: true,
        rejectionReason: true,
        booking: {
          select: {
            ...bookingSelect.select,
            total: true,
            amountPaid: true,
            amountRefunded: true,
            paymentDueAt: true,
          },
        },
      },
    }),
    db.payment.count({ where }),
  ]);
  return {
    rows: rows.map((p) => ({
      ...p,
      amount: money(p.amount),
      booking: {
        ...p.booking,
        total: money(p.booking.total),
        paid: new Decimal(p.booking.amountPaid.toString())
          .minus(p.booking.amountRefunded.toString())
          .toFixed(2),
      },
    })),
    total,
    page: f.page,
    pages: Math.max(1, Math.ceil(total / size)),
  };
}

/** Bookings that still owe money, and cancelled ones holding money that should go back. */
export async function listOutstanding(actor: StaffActor) {
  authorize(actor, "payment:view");
  const rows = await db.booking.findMany({
    where: {
      status: { in: ["AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
      total: { gt: 0 },
    },
    orderBy: { travelDate: "asc" },
    take: 2000,
    select: {
      id: true,
      reference: true,
      contactName: true,
      status: true,
      travelDate: true,
      paymentDueAt: true,
      currency: true,
      total: true,
      depositDue: true,
      amountPaid: true,
      amountRefunded: true,
      paymentStatus: true,
      preferredPaymentMethod: true,
      productSnapshot: true,
      payments: { where: { status: "PENDING_VERIFICATION" }, select: { id: true } },
    },
  });
  const shaped = rows.map((b) => {
    const net = new Decimal(b.amountPaid.toString()).minus(b.amountRefunded.toString());
    return {
      id: b.id,
      reference: b.reference,
      contactName: b.contactName,
      title: ((b.productSnapshot ?? {}) as { title?: string }).title ?? "",
      status: b.status,
      travelDate: b.travelDate.toISOString().slice(0, 10),
      paymentDueAt: b.paymentDueAt,
      currency: b.currency,
      total: money(b.total),
      paid: net.toFixed(2),
      balance: Decimal.max(new Decimal(b.total.toString()).minus(net), 0).toFixed(2),
      paymentStatus: b.paymentStatus,
      method: b.preferredPaymentMethod,
      toCheck: b.payments.length,
    };
  });
  return {
    owed: shaped.filter((b) => b.status !== "CANCELLED" && Number(b.balance) > 0),
    toReturn: shaped.filter((b) => b.status === "CANCELLED" && Number(b.paid) > 0),
  };
}

export async function bookingPayments(actor: StaffActor, bookingId: string) {
  authorize(actor, "payment:view");
  const b = await db.booking.findUnique({
    where: { id: bookingId },
    select: {
      total: true,
      depositDue: true,
      currency: true,
      status: true,
      payments: {
        orderBy: { createdAt: "asc" },
        include: { refunds: { select: { amount: true, status: true } } },
      },
      refunds: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!b) return null;
  const ledger = deriveLedger({
    total: b.total,
    depositDue: b.depositDue,
    payments: b.payments.map((p) => ({ status: p.status, amount: p.amountInBookingCurrency })),
    refunds: b.refunds,
  });
  const staffIds = [
    ...new Set(
      [...b.payments.map((p) => p.verifiedById), ...b.refunds.map((r) => r.processedById)].filter(
        (v): v is string => !!v,
      ),
    ),
  ];
  const staff = await db.user.findMany({ where: { id: { in: staffIds } }, select: { id: true, name: true } });
  const who = (id: string | null) => (id ? (staff.find((s) => s.id === id)?.name ?? "Staff") : null);
  return {
    ledger,
    depositDue: b.depositDue ? money(b.depositDue) : null,
    currency: b.currency,
    payments: b.payments
      .filter((p) => p.status !== "CREATED" && p.status !== "VOIDED")
      .map((p) => ({
        id: p.id,
        method: p.method,
        status: p.status,
        amount: money(p.amount),
        refundable: Decimal.max(
          new Decimal(p.amount.toString()).minus(
            p.refunds
              .filter((r) => r.status !== "REJECTED")
              .reduce((s, r) => s.plus(r.amount.toString()), new Decimal(0)),
          ),
          0,
        ).toFixed(2),
        paidAt: p.paidAt,
        createdAt: p.createdAt,
        customerReference: p.customerReference,
        providerCaptureId: p.providerCaptureId,
        hasProof: !!p.proofAssetId,
        verifiedBy: who(p.verifiedById),
        rejectionReason: p.rejectionReason,
      })),
    refunds: b.refunds.map((r) => ({
      id: r.id,
      amount: money(r.amount),
      status: r.status,
      reason: r.reason,
      processedAt: r.processedAt,
      createdAt: r.createdAt,
      by: who(r.processedById),
      providerRefundId: r.providerRefundId,
    })),
  };
}

const verifySchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approve") }),
  z.object({
    decision: z.literal("reject"),
    reason: z.string().trim().min(3, "Say why the payment is rejected.").max(500),
  }),
]);

/** Staff approve or reject a transfer the traveller reported. Approving counts the money. */
export async function verifyPayment(actor: StaffActor, paymentId: string, raw: unknown, now = new Date()) {
  authorize(actor, "payment:verify");
  const input = verifySchema.parse(raw);
  const result = await db.$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!p) throw new PaymentError("Payment not found.");
    if (p.method === "PAYPAL")
      throw new PaymentError("PayPal payments are confirmed by PayPal, not by hand.");
    const n = await tx.payment.updateMany({
      where: { id: p.id, status: "PENDING_VERIFICATION" },
      data:
        input.decision === "approve"
          ? { status: "COMPLETED", verifiedById: actor.userId, verifiedAt: now, paidAt: now }
          : {
              status: "REJECTED",
              verifiedById: actor.userId,
              verifiedAt: now,
              rejectionReason: input.reason,
            },
    });
    if (n.count !== 1) throw new PaymentError("This payment was already checked.");
    const ledger = await applyLedger(tx, p.bookingId, actor.userId, now);
    await tx.bookingEvent.create({
      data: {
        bookingId: p.bookingId,
        actorId: actor.userId,
        type: input.decision === "approve" ? "payment_approved" : "payment_rejected",
        data: { paymentId: p.id, amount: money(p.amount) },
      },
    });
    await audit(
      {
        actorId: actor.userId,
        action: `payment.${input.decision}`,
        entityType: "payment",
        entityId: p.id,
        before: { status: p.status },
        after: {
          status: input.decision === "approve" ? "COMPLETED" : "REJECTED",
          ...(input.decision === "reject" ? { reason: input.reason } : {}),
        },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
    return { bookingId: p.bookingId, amount: money(p.amount), method: p.method, confirmed: ledger.confirmed };
  });
  await sendPaymentEmail(input.decision === "approve" ? "paid" : "rejected", {
    bookingId: result.bookingId,
    amount: result.amount,
    method: result.method,
    note: input.decision === "reject" ? input.reason : null,
  });
  if (result.confirmed) await sendConfirmedEmail(result.bookingId);
  return result;
}

const recordSchema = z.object({
  method: z
    .enum(PAYMENT_METHODS)
    .refine((m) => m !== "PAYPAL", "PayPal payments are recorded automatically."),
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter an amount such as 120 or 120.50."),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date the money arrived."),
  customerReference: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => v || null),
});

/** Staff record money received outside the website (cash on the day, a transfer seen in the bank). */
export async function recordPayment(actor: StaffActor, bookingId: string, raw: unknown, now = new Date()) {
  authorize(actor, "payment:verify");
  const input = recordSchema.parse(raw);
  if (Number(input.amount) <= 0) throw new PaymentError("The amount must be more than zero.");
  const paidAt = cairoToUtc(input.paidOn, "12:00");
  // Compare the day, not noon: a payment taken this morning in Cairo is valid before midday.
  if (cairoToUtc(input.paidOn, "00:00") > now) throw new PaymentError("The date cannot be in the future.");
  const result = await db.$transaction(async (tx) => {
    const b = await tx.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, currency: true, status: true },
    });
    if (!b) throw new PaymentError("Booking not found.");
    if (b.status === "REFUNDED") throw new PaymentError("This booking has been refunded.");
    const p = await tx.payment.create({
      data: {
        bookingId: b.id,
        method: input.method,
        status: "COMPLETED",
        amount: input.amount,
        amountInBookingCurrency: input.amount,
        currency: b.currency,
        customerReference: input.customerReference,
        verifiedById: actor.userId,
        verifiedAt: now,
        paidAt,
      },
    });
    const ledger = await applyLedger(tx, b.id, actor.userId, now);
    await tx.bookingEvent.create({
      data: {
        bookingId: b.id,
        actorId: actor.userId,
        type: "payment_recorded",
        data: { paymentId: p.id, amount: input.amount, method: input.method },
      },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "payment.record",
        entityType: "payment",
        entityId: p.id,
        after: { bookingId: b.id, method: input.method, amount: input.amount, paidOn: input.paidOn },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
    return { confirmed: ledger.confirmed };
  });
  await sendPaymentEmail("paid", { bookingId, amount: input.amount, method: input.method });
  if (result.confirmed) await sendConfirmedEmail(bookingId);
}

const refundSchema = z.object({
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter an amount such as 120 or 120.50."),
  reason: z.string().trim().min(3, "Give a reason for the refund.").max(1000),
  /** Manual methods: staff confirm they already sent the money back. */
  sent: z.boolean().default(false),
});

/**
 * Refunds part or all of one payment. PayPal payments are refunded through PayPal; for the other
 * methods staff send the money themselves and record it here.
 */
export async function refundPayment(actor: StaffActor, paymentId: string, raw: unknown, now = new Date()) {
  authorize(actor, "payment:refund");
  const input = refundSchema.parse(raw);
  if (Number(input.amount) <= 0) throw new PaymentError("The amount must be more than zero.");
  const p = await db.payment.findUnique({ where: { id: paymentId }, include: { refunds: true } });
  if (!p || p.status !== "COMPLETED") throw new PaymentError("Only received payments can be refunded.");
  const already = p.refunds
    .filter((r) => r.status !== "REJECTED")
    .reduce((s, r) => s.plus(r.amount.toString()), new Decimal(0));
  if (already.plus(input.amount).gt(p.amount.toString()))
    throw new PaymentError(
      `At most ${new Decimal(p.amount.toString()).minus(already).toFixed(2)} can still be refunded from this payment.`,
    );
  if (p.method !== "PAYPAL" && !input.sent)
    throw new PaymentError("Send the money back first, then tick the box to record it.");
  if (p.method === "PAYPAL" && !p.providerCaptureId)
    throw new PaymentError("This PayPal payment has no capture to refund.");

  const refund = await db.refund.create({
    data: {
      paymentId: p.id,
      bookingId: p.bookingId,
      amount: input.amount,
      currency: p.currency,
      reason: input.reason,
      status: p.method === "PAYPAL" ? "APPROVED" : "COMPLETED",
      processedById: actor.userId,
      processedAt: p.method === "PAYPAL" ? null : now,
    },
  });
  let status = refund.status;
  if (p.method === "PAYPAL") {
    try {
      const res = await refundCapture(
        p.providerCaptureId!,
        new Decimal(input.amount).toFixed(2),
        p.currency,
        `refund-${refund.id}`,
      );
      status = res.status === "COMPLETED" ? "COMPLETED" : "PROCESSING";
      await db.refund.update({
        where: { id: refund.id },
        data: { status, providerRefundId: res.id, processedAt: status === "COMPLETED" ? now : null },
      });
    } catch (e) {
      await db.refund.update({ where: { id: refund.id }, data: { status: "REJECTED" } });
      if (e instanceof PayPalError) throw new PaymentError(`PayPal refused the refund: ${e.message}`);
      throw e;
    }
  }
  await db.$transaction(async (tx) => {
    await applyLedger(tx, p.bookingId, actor.userId, now);
    await tx.bookingEvent.create({
      data: {
        bookingId: p.bookingId,
        actorId: actor.userId,
        type: "refund",
        data: { refundId: refund.id, amount: input.amount, status },
      },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "payment.refund",
        entityType: "refund",
        entityId: refund.id,
        after: { paymentId: p.id, amount: input.amount, reason: input.reason, status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
  if (status === "COMPLETED")
    await sendPaymentEmail("refunded", {
      bookingId: p.bookingId,
      amount: new Decimal(input.amount).toFixed(2),
      method: p.method,
    });
  return { status };
}

export async function listRefunds(actor: StaffActor) {
  authorize(actor, "payment:view");
  const rows = await db.refund.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      amount: true,
      currency: true,
      status: true,
      reason: true,
      createdAt: true,
      processedAt: true,
      providerRefundId: true,
      payment: { select: { method: true } },
      booking: bookingSelect,
    },
  });
  return rows.map((r) => ({ ...r, amount: money(r.amount) }));
}

/** Staff-only download of a traveller's transfer receipt. */
export async function paymentProof(actor: StaffActor, paymentId: string) {
  authorize(actor, "payment:view");
  const p = await db.payment.findUnique({ where: { id: paymentId }, select: { proofAssetId: true } });
  if (!p?.proofAssetId) return null;
  const mime = proofMime(p.proofAssetId);
  const data = await readStoredFile(`proofs/${p.proofAssetId}`);
  return data && mime ? { data, mime, name: p.proofAssetId } : null;
}

// ───────────── Revenue report ─────────────

const reportSchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

/** Money received and refunded by month (Cairo calendar) and method; amounts in USD (Q3). */
export async function revenueReport(actor: StaffActor, raw: unknown, now = new Date()) {
  authorize(actor, "finance:view");
  const f = reportSchema.parse(raw);
  const to = f.to ?? cairoDate(now);
  const from = f.from ?? `${to.slice(0, 4)}-01-01`;
  const start = cairoToUtc(from, "00:00");
  const end = new Date(cairoToUtc(to, "00:00").getTime() + 86_400_000);
  const [payments, refunds] = await Promise.all([
    db.payment.findMany({
      where: { status: "COMPLETED", paidAt: { gte: start, lt: end } },
      select: { method: true, amountInBookingCurrency: true, paidAt: true },
    }),
    db.refund.findMany({
      where: { status: "COMPLETED", processedAt: { gte: start, lt: end } },
      select: { amount: true, processedAt: true, payment: { select: { method: true } } },
    }),
  ]);
  const month = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).format(
      d,
    );
  const key = (m: string, method: string) => `${m}|${method}`;
  const rows = new Map<
    string,
    { month: string; method: string; received: Decimal; refunded: Decimal; count: number }
  >();
  const row = (m: string, method: string) => {
    const k = key(m, method);
    if (!rows.has(k))
      rows.set(k, { month: m, method, received: new Decimal(0), refunded: new Decimal(0), count: 0 });
    return rows.get(k)!;
  };
  for (const p of payments) {
    const r = row(month(p.paidAt!), p.method);
    r.received = r.received.plus(p.amountInBookingCurrency.toString());
    r.count++;
  }
  for (const x of refunds) {
    const r = row(month(x.processedAt!), x.payment.method);
    r.refunded = r.refunded.plus(x.amount.toString());
  }
  const list = [...rows.values()]
    .sort((a, b) => a.month.localeCompare(b.month) || a.method.localeCompare(b.method))
    .map((r) => ({
      month: r.month,
      method: r.method,
      count: r.count,
      received: r.received.toFixed(2),
      refunded: r.refunded.toFixed(2),
      net: r.received.minus(r.refunded).toFixed(2),
    }));
  const totals = list.reduce(
    (t, r) => ({
      count: t.count + r.count,
      received: t.received.plus(r.received),
      refunded: t.refunded.plus(r.refunded),
    }),
    { count: 0, received: new Decimal(0), refunded: new Decimal(0) },
  );
  return {
    from,
    to,
    rows: list,
    totals: {
      count: totals.count,
      received: totals.received.toFixed(2),
      refunded: totals.refunded.toFixed(2),
      net: totals.received.minus(totals.refunded).toFixed(2),
    },
  };
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** Every received payment and refund in the period, one line each, for the accountant. */
export async function exportPaymentsCsv(actor: StaffActor, raw: unknown, now = new Date()) {
  authorize(actor, "finance:export");
  const { from, to } = await revenueReport(actor, raw, now);
  const start = cairoToUtc(from, "00:00");
  const end = new Date(cairoToUtc(to, "00:00").getTime() + 86_400_000);
  const [payments, refunds] = await Promise.all([
    db.payment.findMany({
      where: { status: "COMPLETED", paidAt: { gte: start, lt: end } },
      orderBy: { paidAt: "asc" },
      select: {
        id: true,
        method: true,
        amount: true,
        currency: true,
        paidAt: true,
        providerCaptureId: true,
        customerReference: true,
        booking: { select: { reference: true, contactName: true } },
      },
    }),
    db.refund.findMany({
      where: { status: "COMPLETED", processedAt: { gte: start, lt: end } },
      orderBy: { processedAt: "asc" },
      select: {
        id: true,
        amount: true,
        currency: true,
        processedAt: true,
        providerRefundId: true,
        reason: true,
        payment: { select: { method: true } },
        booking: { select: { reference: true, contactName: true } },
      },
    }),
  ]);
  const lines = [
    [
      "Type",
      "Date (UTC)",
      "Booking",
      "Customer",
      "Method",
      "Amount",
      "Currency",
      "Provider or bank reference",
      "Record id",
    ],
    ...payments.map((p) => [
      "Payment",
      p.paidAt!.toISOString(),
      p.booking.reference,
      p.booking.contactName,
      METHOD_LABEL[p.method],
      money(p.amount),
      p.currency,
      p.providerCaptureId ?? p.customerReference ?? "",
      p.id,
    ]),
    ...refunds.map((r) => [
      "Refund",
      r.processedAt!.toISOString(),
      r.booking.reference,
      r.booking.contactName,
      METHOD_LABEL[r.payment.method],
      `-${money(r.amount)}`,
      r.currency,
      r.providerRefundId ?? "",
      r.id,
    ]),
  ];
  await audit({
    actorId: actor.userId,
    action: "finance.export",
    entityType: "payment",
    entityId: "csv",
    after: { from, to, rows: lines.length - 1 },
    ipAddress: actor.ipAddress,
  });
  return {
    filename: `payments-${from}-to-${to}.csv`,
    csv: lines.map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n",
  };
}
