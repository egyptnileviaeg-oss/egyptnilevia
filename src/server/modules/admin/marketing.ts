import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { toCsv } from "@/server/modules/booking/staff-edit";
import { cairoToUtc } from "@/server/modules/booking/time";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Coupons and newsletter subscribers (dashboard redesign R7). Coupons are applied by the booking
 * engine (pricing.ts); this module only manages them. Amounts are US dollars, kept as Decimal.
 */
const money = z
  .string()
  .trim()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, "Enter an amount such as 10 or 12.50");
const optMoney = z.preprocess((v) => (v === "" || v == null ? null : v), money.nullable());
const optInt = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.coerce.number().int().min(1).max(100000).nullable(),
);
const optDay = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date")
    .nullable(),
);

const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,40}$/, "Use 3 to 40 letters, numbers or hyphens"),
    type: z.enum(["PERCENTAGE", "FIXED"]),
    value: money,
    startsOn: optDay,
    endsOn: optDay,
    maxUses: optInt,
    maxUsesPerCustomer: optInt,
    minBookingAmount: optMoney,
    active: z.coerce.boolean().default(true),
  })
  .refine((c) => c.type !== "PERCENTAGE" || Number(c.value) <= 100, {
    message: "A percentage cannot be more than 100.",
    path: ["value"],
  })
  .refine((c) => Number(c.value) > 0, { message: "Enter a value above zero.", path: ["value"] })
  .refine((c) => !c.startsOn || !c.endsOn || c.startsOn <= c.endsOn, {
    message: "The end date is before the start date.",
    path: ["endsOn"],
  });

/** Dates are Cairo days: a coupon runs from the start of its first day to the end of its last. */
const asStart = (d: string | null) => (d ? cairoToUtc(d, "00:00") : null);
const asEnd = (d: string | null) => (d ? cairoToUtc(d, "23:59") : null);

export async function listCoupons(actor: StaffActor) {
  authorize(actor, "marketing:view");
  const rows = await db.coupon.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] });
  const now = new Date();
  return rows.map((c) => ({
    id: c.id,
    code: c.code,
    type: c.type,
    value: c.value.toFixed(2),
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    maxUses: c.maxUses,
    maxUsesPerCustomer: c.maxUsesPerCustomer,
    usedCount: c.usedCount,
    minBookingAmount: c.minBookingAmount?.toFixed(2) ?? null,
    active: c.active,
    state: !c.active
      ? ("off" as const)
      : c.endsAt && c.endsAt < now
        ? ("ended" as const)
        : c.startsAt && c.startsAt > now
          ? ("scheduled" as const)
          : c.maxUses != null && c.usedCount >= c.maxUses
            ? ("usedUp" as const)
            : ("live" as const),
  }));
}

export async function saveCoupon(actor: StaffActor, id: string | null, raw: unknown) {
  authorize(actor, "marketing:edit");
  const c = couponSchema.parse(raw);
  const data = {
    code: c.code,
    type: c.type,
    value: new Prisma.Decimal(c.value),
    currency: c.type === "FIXED" ? "USD" : null,
    startsAt: asStart(c.startsOn),
    endsAt: asEnd(c.endsOn),
    maxUses: c.maxUses,
    maxUsesPerCustomer: c.maxUsesPerCustomer,
    minBookingAmount: c.minBookingAmount ? new Prisma.Decimal(c.minBookingAmount) : null,
    active: c.active,
  };
  const clash = await db.coupon.findUnique({ where: { code: c.code }, select: { id: true } });
  if (clash && clash.id !== id) throw new EditError("Another coupon already uses this code.");
  return db.$transaction(async (tx) => {
    const row = id
      ? await tx.coupon.update({ where: { id }, data, select: { id: true } })
      : await tx.coupon.create({ data, select: { id: true } });
    await audit(
      {
        actorId: actor.userId,
        action: id ? "coupon.update" : "coupon.create",
        entityType: "Coupon",
        entityId: row.id,
        after: { code: c.code, type: c.type, value: c.value, active: c.active },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
    return row.id;
  });
}

export async function setCouponActive(actor: StaffActor, id: string, active: boolean) {
  authorize(actor, "marketing:edit");
  const c = await db.coupon.findUnique({ where: { id }, select: { active: true } });
  if (!c) throw new EditError("This coupon no longer exists.");
  await db.$transaction(async (tx) => {
    await tx.coupon.update({ where: { id }, data: { active } });
    await audit(
      {
        actorId: actor.userId,
        action: active ? "coupon.activate" : "coupon.deactivate",
        entityType: "Coupon",
        entityId: id,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Deletes an unused coupon. A coupon that was used stays for the booking records; switch it off instead. */
export async function deleteCoupon(actor: StaffActor, id: string) {
  authorize(actor, "marketing:edit");
  const c = await db.coupon.findUnique({
    where: { id },
    select: { code: true, _count: { select: { redemptions: true, bookings: true } } },
  });
  if (!c) throw new EditError("This coupon no longer exists.");
  if (c._count.redemptions || c._count.bookings)
    throw new EditError("This coupon was used by bookings, so it is kept. Switch it off instead.");
  await db.$transaction(async (tx) => {
    await tx.coupon.delete({ where: { id } });
    await audit(
      {
        actorId: actor.userId,
        action: "coupon.delete",
        entityType: "Coupon",
        entityId: id,
        before: { code: c.code },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

const SUB_PAGE = 50;
export const SUBSCRIBER_STATUSES = ["pending", "subscribed", "unsubscribed"] as const;

function subscriberWhere(filter: { status?: string; q?: string }): Prisma.NewsletterSubscriberWhereInput {
  const status = SUBSCRIBER_STATUSES.find((s) => s === filter.status);
  const q = filter.q?.trim().slice(0, 100);
  return { ...(status ? { status } : {}), ...(q ? { email: { contains: q } } : {}) };
}

export async function listSubscribers(
  actor: StaffActor,
  filter: { status?: string; q?: string; page?: number } = {},
) {
  authorize(actor, "marketing:view");
  const where = subscriberWhere(filter);
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total, counts] = await Promise.all([
    db.newsletterSubscriber.findMany({
      where,
      orderBy: { consentAt: "desc" },
      skip: (page - 1) * SUB_PAGE,
      take: SUB_PAGE,
      select: {
        id: true,
        email: true,
        locale: true,
        status: true,
        consentAt: true,
        confirmedAt: true,
        unsubscribedAt: true,
      },
    }),
    db.newsletterSubscriber.count({ where }),
    db.newsletterSubscriber.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    page,
    pages: Math.max(1, Math.ceil(total / SUB_PAGE)),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Record<string, number>,
  };
}

/** Confirmed subscribers only (double opt-in), for sending through an email service. Personal data: customer:export. */
export async function exportSubscribersCsv(actor: StaffActor) {
  authorize(actor, "marketing:view");
  authorize(actor, "customer:export");
  const rows = await db.newsletterSubscriber.findMany({
    where: { status: "subscribed" },
    orderBy: { confirmedAt: "asc" },
    select: { email: true, locale: true, confirmedAt: true },
  });
  await audit({
    actorId: actor.userId,
    action: "newsletter.export",
    entityType: "NewsletterSubscriber",
    entityId: "all",
    after: { count: rows.length },
    ipAddress: actor.ipAddress,
  });
  return toCsv(
    ["email", "language", "confirmed_at_utc"],
    rows.map((r) => [r.email, r.locale, r.confirmedAt?.toISOString() ?? ""]),
  );
}
