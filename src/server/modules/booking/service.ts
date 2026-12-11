import "server-only";
import { readBankAccounts } from "@/server/modules/payments/bank-accounts";
import { travellerPaymentMethods } from "@/server/modules/payments/public-methods";
import { payPath, payUrl } from "@/server/modules/payments/token";
import { notify } from "@/server/modules/customer/notifications";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { Locale } from "@/i18n/config";
import { db, type Tx } from "@/server/db";
import { env } from "@/server/env";
import {
  renderBookingEmail,
  renderStaffBookingNotice,
  type BookingEmailKind,
} from "@/server/modules/email/booking-templates";
import { queueEmail } from "@/server/modules/email/outbox";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { clientIp, normalizeEmail } from "@/server/modules/security/request";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { earliestRequestDate, isBookable } from "./availability";
import { localizedField } from "./catalog";
import { blackoutDates, usesDepartures } from "./departures";
import {
  computeQuote,
  MAX_TRAVELLERS,
  travellerCount,
  type PricingCoupon,
  type PricingTax,
  type Quote,
  type QuoteError,
} from "./pricing";
import { newBookingReference } from "./reference";
import { getBookingSettings } from "./settings";
import type { BookingStatus, SeatState } from "./status";
import { cairoDate, cairoTime, dateOnly } from "./time";

/**
 * Booking use cases for visitors: price a selection and create a booking. Prices are always worked out
 * here from database records (ARCHITECTURE.md §5.1); amounts sent by the browser are never used.
 */

const PAYMENT_METHODS = ["PAYPAL", "BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH", "CASH_ON_SITE"] as const;
const id = z.string().trim().min(1).max(32);
const count = (max: number) => z.coerce.number().int().min(0).max(max);
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

export const selectionSchema = z.object({
  productId: id,
  departureId: id.optional(),
  date: z.iso.date().optional(),
  pax: z.object({
    ADULT: count(MAX_TRAVELLERS),
    CHILD: count(MAX_TRAVELLERS),
    INFANT: count(MAX_TRAVELLERS),
  }),
  options: z.record(id, count(MAX_TRAVELLERS)).default({}),
  pickupPointId: id.optional(),
  couponCode: z
    .string()
    .trim()
    .toUpperCase()
    .max(40)
    .optional()
    .transform((v) => v || undefined),
  email: z
    .email()
    .max(254)
    .transform(normalizeEmail)
    .optional()
    .or(z.literal("").transform(() => undefined)),
});
export type Selection = z.input<typeof selectionSchema>;

export const bookingSchema = selectionSchema.extend({
  contact: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.email().max(254).transform(normalizeEmail),
    phone: z.string().trim().min(6).max(40),
    country: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional()
      .or(z.literal("").transform(() => undefined)),
  }),
  travellers: z
    .array(
      z.object({
        fullName: z.string().trim().min(2).max(160),
        paxType: z.enum(["ADULT", "CHILD", "INFANT"]),
      }),
    )
    .min(1)
    .max(MAX_TRAVELLERS),
  pickupDetails: optional(500),
  notes: optional(2000),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  acceptTerms: z.literal(true),
});
export type BookingInput = z.input<typeof bookingSchema>;

export type BookingError =
  | QuoteError
  | "invalid"
  | "notFound"
  | "unavailable"
  | "soldOut"
  | "dateNotAllowed"
  | "coupon"
  | "travellers"
  | "tooManyRequests";

type Resolved = {
  product: {
    id: string;
    code: string;
    type: string;
    bookingMode: "INSTANT" | "ON_REQUEST";
    pricingModel: string;
    cutoffHours: number;
    currency: string;
    durationDays: number | null;
    durationMinutes: number | null;
    title: string;
    slug: string;
  };
  departure: { id: string; startsAt: Date } | null;
  travelDate: string;
  pickup: { id: string; name: string } | null;
  quote: Quote;
};

class BookingFailure extends Error {
  constructor(public readonly code: BookingError) {
    super(code);
  }
}

async function couponFor(
  code: string | undefined,
  email: string | undefined,
): Promise<PricingCoupon | null | "notFound"> {
  if (!code) return null;
  const c = await db.coupon.findUnique({ where: { code } });
  if (!c) return "notFound";
  const customerUses = email
    ? await db.booking.count({
        where: { couponId: c.id, contactEmail: email, status: { notIn: ["CANCELLED", "REFUNDED"] } },
      })
    : 0;
  const list = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null;
  return {
    id: c.id,
    code: c.code,
    type: c.type,
    value: c.value.toString(),
    currency: c.currency,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    maxUses: c.maxUses,
    usedCount: c.usedCount,
    maxUsesPerCustomer: c.maxUsesPerCustomer,
    customerUses,
    minBookingAmount: c.minBookingAmount?.toString() ?? null,
    productIds: list(c.productIds),
    customerEmails: list(c.customerEmails),
    active: c.active,
  };
}

/** Loads everything a selection refers to, checks it can be sold, and prices it. */
async function resolve(locale: Locale, s: z.output<typeof selectionSchema>, now: Date): Promise<Resolved> {
  const p = await db.product.findFirst({
    where: { id: s.productId, status: "PUBLISHED", deletedAt: null },
    include: {
      translations: { where: { locale, status: "PUBLISHED" } },
      priceTiers: true,
      options: true,
    },
  });
  const t = p?.translations[0];
  if (!p || !t) throw new BookingFailure("notFound");
  const seats = travellerCount(s.pax);

  let departure: Resolved["departure"] = null;
  let travelDate: string;
  if (await usesDepartures(p.id, now)) {
    if (!s.departureId) throw new BookingFailure("invalid");
    const d = await db.departure.findFirst({ where: { id: s.departureId, productId: p.id } });
    if (!d) throw new BookingFailure("unavailable");
    travelDate = cairoDate(d.startsAt);
    const blackouts = await blackoutDates(p.id, travelDate, travelDate);
    // Closed, past the cut-off or blacked out: unavailable. Open but full: sold out (checked next).
    if (!isBookable(d, { cutoffHours: p.cutoffHours, blackouts, now, seats: 0 }))
      throw new BookingFailure("unavailable");
    if (!isBookable(d, { cutoffHours: p.cutoffHours, blackouts, now, seats }))
      throw new BookingFailure("soldOut");
    departure = { id: d.id, startsAt: d.startsAt };
  } else {
    // Without fixed departures the traveller picks a date (D-068; requests only before, D-042).
    if (!s.date) throw new BookingFailure("invalid");
    travelDate = s.date;
    const blackouts = await blackoutDates(p.id, travelDate, travelDate);
    if (travelDate < earliestRequestDate(p.cutoffHours, now) || blackouts.has(travelDate)) {
      throw new BookingFailure("dateNotAllowed");
    }
  }

  let pickup: { id: string; name: string; fee: string | null } | null = null;
  if (s.pickupPointId) {
    const pp = await db.pickupPoint.findFirst({
      where: {
        id: s.pickupPointId,
        OR: [{ productId: p.id }, { productId: null, destinationId: p.primaryDestinationId }],
      },
    });
    if (!pp) throw new BookingFailure("invalid");
    pickup = { id: pp.id, name: pp.name, fee: pp.extraFee?.toString() ?? null };
  }

  const taxes: PricingTax[] = (await db.taxFee.findMany({ where: { active: true } }))
    .filter((x) => x.appliesToAll || (Array.isArray(x.productIds) && x.productIds.includes(p.id)))
    .map((x) => ({
      id: x.id,
      name: x.name,
      kind: x.kind,
      value: x.value.toString(),
      inclusive: x.inclusive,
    }));

  const coupon = await couponFor(s.couponCode, s.email);
  const result = computeQuote({
    product: {
      id: p.id,
      pricingModel: p.pricingModel,
      currency: p.baseCurrency,
      minParticipants: p.minParticipants,
      maxParticipants: p.maxParticipants,
      depositType: p.depositType,
      depositValue: p.depositValue?.toString() ?? null,
    },
    tiers: p.priceTiers.map((x) => ({
      id: x.id,
      label: x.label,
      validFrom: x.validFrom ? dateOnly(x.validFrom) : null,
      validTo: x.validTo ? dateOnly(x.validTo) : null,
      paxType: x.paxType,
      minGroupSize: x.minGroupSize,
      maxGroupSize: x.maxGroupSize,
      amount: x.amount.toString(),
      priority: x.priority,
    })),
    options: p.options.map((o) => ({
      id: o.id,
      name: localizedField(o.translations, locale, "name") ?? "",
      pricingModel: o.pricingModel,
      amount: o.amount.toString(),
      required: o.required,
      maxQuantity: o.maxQuantity,
      active: o.active && !!localizedField(o.translations, locale, "name"),
    })),
    taxes,
    date: travelDate,
    pax: s.pax,
    optionQuantities: s.options,
    pickup: pickup ? { label: pickup.name, fee: pickup.fee } : null,
    coupon: coupon === "notFound" ? null : coupon,
    email: s.email,
    now,
  });
  if (!result.ok) throw new BookingFailure(result.error);
  const quote =
    coupon === "notFound" ? { ...result.quote, couponProblem: "notFound" as const } : result.quote;
  return {
    product: {
      id: p.id,
      code: p.code,
      type: p.type,
      bookingMode: p.bookingMode,
      pricingModel: p.pricingModel,
      cutoffHours: p.cutoffHours,
      currency: p.baseCurrency,
      durationDays: p.durationDays,
      durationMinutes: p.durationMinutes,
      title: t.title,
      slug: t.slug,
    },
    departure,
    travelDate,
    pickup: pickup ? { id: pickup.id, name: pickup.name } : null,
    quote,
  };
}

export type QuoteResult = { ok: true; quote: Quote; travelDate: string } | { ok: false; error: BookingError };

/** Prices a selection for the review step. */
export async function quoteSelection(locale: Locale, raw: unknown, now = new Date()): Promise<QuoteResult> {
  const parsed = selectionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    const r = await resolve(locale, parsed.data, now);
    return { ok: true, quote: r.quote, travelDate: r.travelDate };
  } catch (e) {
    if (e instanceof BookingFailure) return { ok: false, error: e.code };
    throw e;
  }
}

export type CreatedBooking = {
  reference: string;
  status: BookingStatus;
  travelDate: string;
  startTime: string | null;
  total: string;
  currency: string;
  paymentDueAt: string | null;
  /** Pay page (with its access key) once the booking can be paid; null for requests. */
  payPath: string | null;
};
export type CreateResult =
  | { ok: true; booking: CreatedBooking }
  | { ok: false; error: BookingError; couponProblem?: Quote["couponProblem"] };

/** Runs a transaction again if InnoDB picked it as a deadlock victim or a lock wait timed out. */
async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const text = String(e);
      if (i < attempts && (text.includes("1213") || text.includes("1205") || text.includes("Deadlock")))
        continue;
      throw e;
    }
  }
}

/**
 * Takes places on a departure with one conditional UPDATE (D-010): the row lock serialises concurrent
 * bookings and the WHERE clause refuses any change that would exceed capacity. Returns false when full.
 */
async function takeSeats(
  tx: Tx,
  departureId: string,
  seats: number,
  as: "HELD" | "RESERVED",
  opts: { closeAt?: Date } = {},
): Promise<boolean> {
  const closeAt = opts.closeAt ?? new Date(0);
  const n =
    as === "RESERVED"
      ? await tx.$executeRaw`
          UPDATE departure SET seatsReserved = seatsReserved + ${seats}
          WHERE id = ${departureId} AND status = 'OPEN' AND startsAt > ${closeAt}
            AND seatsReserved + seatsHeld + ${seats} <= capacity`
      : await tx.$executeRaw`
          UPDATE departure SET seatsHeld = seatsHeld + ${seats}
          WHERE id = ${departureId} AND status = 'OPEN' AND startsAt > ${closeAt}
            AND seatsReserved + seatsHeld + ${seats} <= capacity`;
  return n === 1;
}

export async function createBooking(
  locale: Locale,
  raw: unknown,
  ctx: { headers: Headers; customerId?: string | null; honeypot?: string; now?: Date; staff?: StaffActor },
): Promise<CreateResult> {
  // Staff bookings (phone, email, walk-in) use the same rules and prices as the website (Phase 6).
  if (ctx.staff) authorize(ctx.staff, "booking:create");
  if (ctx.honeypot) return { ok: false, error: "invalid" };
  const parsed = bookingSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const input = { ...parsed.data, email: parsed.data.contact.email };
  const now = ctx.now ?? new Date();

  const typed = { ADULT: 0, CHILD: 0, INFANT: 0 };
  for (const tr of input.travellers) typed[tr.paxType]++;
  if (
    typed.ADULT !== input.pax.ADULT ||
    typed.CHILD !== input.pax.CHILD ||
    typed.INFANT !== input.pax.INFANT
  ) {
    return { ok: false, error: "travellers" };
  }
  if (
    !ctx.staff &&
    !(await consumeAll(
      [`booking:ip:${clientIp(ctx.headers)}`, `booking:email:${input.email}`],
      RATE_LIMITS.booking,
    ))
  ) {
    return { ok: false, error: "tooManyRequests" };
  }

  let r: Resolved;
  try {
    r = await resolve(locale, input, now);
  } catch (e) {
    if (e instanceof BookingFailure) return { ok: false, error: e.code };
    throw e;
  }
  if (input.couponCode && r.quote.couponProblem)
    return { ok: false, error: "coupon", couponProblem: r.quote.couponProblem };
  if (input.paymentMethod) {
    if (!(await travellerPaymentMethods()).some((m) => m.code === input.paymentMethod))
      return { ok: false, error: "invalid" };
  }

  const settings = await getBookingSettings();
  const seats = r.quote.travellers;
  // Choosing PayPal (account or card) means paying now: the booking waits for the payment and is
  // confirmed only once PayPal reports it captured, whatever the booking mode.
  const payOnline = input.paymentMethod === "PAYPAL";
  const payNow = (settings.requirePrepayment || payOnline) && Number(r.quote.total) > 0;
  let status: BookingStatus;
  let seatState: SeatState;
  let holdUntil: Date | null = null;
  let paymentDueAt: Date | null = null;
  if (r.product.bookingMode === "INSTANT" || (payOnline && payNow)) {
    status = payNow ? "AWAITING_PAYMENT" : "CONFIRMED";
    seatState = !r.departure ? "NONE" : payNow ? "HELD" : "RESERVED";
    if (payNow) holdUntil = paymentDueAt = new Date(now.getTime() + settings.paymentHoldHours * 3600_000);
  } else {
    status = "PENDING";
    seatState = r.departure ? "HELD" : "NONE";
    if (r.departure) holdUntil = new Date(now.getTime() + settings.requestHoldHours * 3600_000);
  }

  let reference = newBookingReference();
  while (await db.booking.findUnique({ where: { reference }, select: { id: true } }))
    reference = newBookingReference();

  const snapshot: Prisma.InputJsonValue = {
    code: r.product.code,
    type: r.product.type,
    title: r.product.title,
    slug: r.product.slug,
    locale,
    bookingMode: r.product.bookingMode,
    pricingModel: r.product.pricingModel,
    durationDays: r.product.durationDays,
    durationMinutes: r.product.durationMinutes,
    cutoffHours: r.product.cutoffHours,
    startsAt: r.departure?.startsAt.toISOString() ?? null,
    startTime: r.departure ? cairoTime(r.departure.startsAt) : null,
    pickupPoint: r.pickup?.name ?? null,
    pax: input.pax,
  };

  try {
    const booking = await withRetry(() =>
      db.$transaction(async (tx) => {
        if (r.departure && seatState !== "NONE") {
          // Sales close `cutoffHours` before the start, so the departure must start after now + cut-off.
          const closeAt = new Date(now.getTime() + r.product.cutoffHours * 3600_000);
          const ok = await takeSeats(tx, r.departure.id, seats, seatState, { closeAt });
          if (!ok) throw new BookingFailure("soldOut");
        }
        if (r.quote.couponId) {
          const n = await tx.$executeRaw`
            UPDATE coupon SET usedCount = usedCount + 1
            WHERE id = ${r.quote.couponId} AND (maxUses IS NULL OR usedCount < maxUses)`;
          if (n !== 1) throw new BookingFailure("coupon");
        }
        const b = await tx.booking.create({
          data: {
            reference,
            customerId: ctx.customerId ?? null,
            contactName: input.contact.name,
            contactEmail: input.contact.email,
            contactPhone: input.contact.phone,
            contactCountry: input.contact.country ?? null,
            productId: r.product.id,
            departureId: r.departure?.id ?? null,
            travelDate: new Date(`${r.travelDate}T00:00:00Z`),
            status,
            productSnapshot: snapshot,
            currency: r.quote.currency,
            subtotal: r.quote.subtotal,
            discountTotal: r.quote.discountTotal,
            taxTotal: r.quote.taxTotal,
            total: r.quote.total,
            depositDue: r.quote.depositDue,
            couponId: r.quote.couponId,
            pickupPointId: r.pickup?.id ?? null,
            pickupDetails: input.pickupDetails ?? null,
            customerNotes: input.notes ?? null,
            locale,
            confirmedAt: status === "CONFIRMED" ? now : null,
            seats,
            seatState,
            paymentDueAt,
            preferredPaymentMethod: input.paymentMethod ?? null,
            source: ctx.staff ? "dashboard" : "web",
            assignedStaffId: ctx.staff?.userId ?? null,
            lines: {
              create: r.quote.lines.map((l) => ({
                kind: l.kind,
                label: l.label,
                paxType: l.paxType,
                quantity: l.quantity,
                unitAmount: l.unitAmount,
                lineTotal: l.lineTotal,
                refId: l.refId,
              })),
            },
            travellers: {
              create: input.travellers.map((tr) => ({ fullName: tr.fullName, paxType: tr.paxType })),
            },
            events: {
              create: {
                type: "created",
                actorId: ctx.staff?.userId ?? null,
                data: { status, seatState, source: ctx.staff ? "dashboard" : "web" },
              },
            },
          },
        });
        if (r.departure && seatState === "HELD" && holdUntil) {
          await tx.bookingHold.create({
            data: { bookingId: b.id, departureId: r.departure.id, seats, expiresAt: holdUntil },
          });
        }
        if (r.quote.couponId) {
          await tx.couponRedemption.create({
            data: { couponId: r.quote.couponId, bookingId: b.id, customerId: ctx.customerId ?? null },
          });
        }
        return b;
      }),
    );
    const created: CreatedBooking = {
      reference: booking.reference,
      status,
      travelDate: r.travelDate,
      startTime: r.departure ? cairoTime(r.departure.startsAt) : null,
      total: r.quote.total,
      currency: r.quote.currency,
      paymentDueAt: paymentDueAt?.toISOString() ?? null,
      payPath: status === "PENDING" || Number(r.quote.total) <= 0 ? null : payPath(locale, booking.reference),
    };
    await notifyCreated(booking.id).catch((e) => console.error("booking email failed", e));
    return { ok: true, booking: created };
  } catch (e) {
    if (e instanceof BookingFailure) return { ok: false, error: e.code };
    throw e;
  }
}

// ───────────── Notifications ─────────────

function trackUrl(locale: string) {
  return new URL(`/${locale}/track-booking`, env().APP_URL).toString();
}

/** The chosen way to pay, with its account or phone numbers: shown in the email, not on the website. */
async function paymentDetails(code: string | null, locale: string, tx: Tx): Promise<string[]> {
  // PayPal and cash have no account details to send.
  if (!code || code === "PAYPAL" || code === "CASH_ON_SITE") return [];
  const m = await tx.paymentMethod.findFirst({ where: { code: code as never, enabled: true } });
  if (!m) return [];
  const all = (m.translations ?? {}) as Record<string, { label?: string; instructions?: string } | undefined>;
  const t = all[locale]?.label ? all[locale]! : (all.en ?? {});
  const lines = [t.label, t.instructions].filter((x): x is string => !!x?.trim());
  if (code === "BANK_TRANSFER")
    for (const a of await readBankAccounts())
      lines.push(
        [
          a.bankName,
          a.holder,
          a.accountNumber && `No. ${a.accountNumber}`,
          a.iban && `IBAN ${a.iban}`,
          a.swift && `SWIFT ${a.swift}`,
          a.currency,
        ]
          .filter(Boolean)
          .join(" · "),
      );
  return lines;
}

/** Sends the traveller email that matches the booking's current state. */
export async function sendBookingEmail(bookingId: string, kind: BookingEmailKind, tx: Tx = db) {
  const b = await tx.booking.findUnique({ where: { id: bookingId } });
  if (!b) return;
  const snap = (b.productSnapshot ?? {}) as { title?: string; startTime?: string | null };
  await queueEmail({
    to: b.contactEmail,
    templateKey: `booking.${kind}`,
    bookingId: b.id,
    ...renderBookingEmail({
      kind,
      locale: b.locale,
      reference: b.reference,
      title: snap.title ?? "",
      travelDate: dateOnly(b.travelDate),
      startTime: snap.startTime ?? null,
      travellers: b.seats,
      total: b.total.toString(),
      currency: b.currency,
      paymentDueAt: b.paymentDueAt,
      trackUrl: trackUrl(b.locale),
      payUrl: payUrl(b.locale, b.reference),
      paymentDetails:
        kind !== "cancelled" && b.paymentStatus !== "FULLY_PAID"
          ? await paymentDetails(b.preferredPaymentMethod, b.locale, tx)
          : undefined,
    }),
  });
  // Customers with an account also see it in their account (links are stored without the language prefix).
  if (b.customerId) {
    await notify(
      {
        userId: b.customerId,
        type: `booking.${kind}`,
        subject: b.reference,
        link: `/customer/bookings/${b.reference}`,
      },
      tx,
    );
  }
}

async function notifyCreated(bookingId: string) {
  const b = await db.booking.findUnique({ where: { id: bookingId } });
  if (!b) return;
  const kind: BookingEmailKind =
    b.status === "CONFIRMED" ? "confirmed" : b.status === "AWAITING_PAYMENT" ? "awaiting" : "request";
  await sendBookingEmail(b.id, kind);
  const { staffEmail } = await getBookingSettings();
  if (staffEmail) {
    const snap = (b.productSnapshot ?? {}) as { title?: string };
    await queueEmail({
      to: staffEmail,
      templateKey: "booking.staff_notice",
      bookingId: b.id,
      ...renderStaffBookingNotice({
        reference: b.reference,
        status: b.status,
        title: snap.title ?? "",
        travelDate: dateOnly(b.travelDate),
        travellers: b.seats,
        url: new URL(`/dashboard/bookings/${b.id}`, env().APP_URL).toString(),
      }),
    });
  }
}
