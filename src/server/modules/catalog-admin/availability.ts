import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { generateDepartures } from "@/server/modules/booking/departures";
import { addDays, cairoDate, cairoTime, dateOnly } from "@/server/modules/booking/time";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { EditError } from "./errors";

/**
 * Availability editing (D-009): rules generate departures; a departure changed by hand becomes a staff
 * override that later rule changes never touch. Capacity can never drop below the places already taken.
 */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dates look like 2027-03-15");
const time = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Times look like 08:30");

const ruleSchema = z
  .object({
    id: z.string().max(32).optional().default(""),
    kind: z.enum(["WEEKLY", "DATE_RANGE", "SPECIFIC_DATES"]),
    daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).max(7).default([]),
    dateFrom: z.preprocess((v) => (v === "" ? null : v), isoDate.nullable()).default(null),
    dateTo: z.preprocess((v) => (v === "" ? null : v), isoDate.nullable()).default(null),
    specificDates: z.array(isoDate).max(366).default([]),
    startTimes: z.array(time).min(1, "Add at least one start time").max(12),
    capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(500),
    active: z.coerce.boolean().default(true),
  })
  .refine((r) => r.kind !== "WEEKLY" || r.daysOfWeek.length > 0, { message: "Choose at least one weekday." })
  .refine((r) => r.kind !== "DATE_RANGE" || (r.dateFrom && r.dateTo), {
    message: "A date range needs a first and a last date.",
  })
  .refine((r) => !r.dateFrom || !r.dateTo || r.dateFrom <= r.dateTo, {
    message: "The range ends before it starts.",
  })
  .refine((r) => r.kind !== "SPECIFIC_DATES" || r.specificDates.length > 0, {
    message: "Add at least one date.",
  });

export async function saveRule(actor: StaffActor, productId: string, raw: unknown) {
  authorize(actor, "availability:edit");
  const r = ruleSchema.parse(raw);
  if (!(await db.product.count({ where: { id: productId, deletedAt: null } })))
    throw new EditError("This product no longer exists.");
  const data = {
    kind: r.kind,
    daysOfWeek: r.kind === "WEEKLY" ? [...new Set(r.daysOfWeek)].sort() : [],
    dateFrom: r.kind !== "SPECIFIC_DATES" && r.dateFrom ? new Date(`${r.dateFrom}T00:00:00Z`) : null,
    dateTo: r.kind !== "SPECIFIC_DATES" && r.dateTo ? new Date(`${r.dateTo}T00:00:00Z`) : null,
    specificDates: r.kind === "SPECIFIC_DATES" ? [...new Set(r.specificDates)].sort() : [],
    startTimes: [...new Set(r.startTimes)].sort(),
    capacity: r.capacity,
    active: r.active,
  };
  const rule = r.id ? await db.availabilityRule.findFirst({ where: { id: r.id, productId } }) : null;
  if (r.id && !rule) throw new EditError("This rule no longer exists.");
  const saved = rule
    ? await db.availabilityRule.update({ where: { id: rule.id }, data })
    : await db.availabilityRule.create({ data: { productId, ...data } });
  await audit({
    actorId: actor.userId,
    action: rule ? "availability.rule.update" : "availability.rule.create",
    entityType: "Product",
    entityId: productId,
    after: { ruleId: saved.id, ...data, dateFrom: r.dateFrom, dateTo: r.dateTo },
    ipAddress: actor.ipAddress,
  });
  return generateDepartures({ productId });
}

export async function deleteRule(actor: StaffActor, productId: string, ruleId: string) {
  authorize(actor, "availability:edit");
  const rule = await db.availabilityRule.findFirst({ where: { id: ruleId, productId } });
  if (!rule) throw new EditError("This rule no longer exists.");
  await db.availabilityRule.delete({ where: { id: ruleId } });
  await audit({
    actorId: actor.userId,
    action: "availability.rule.delete",
    entityType: "Product",
    entityId: productId,
    before: { ruleId },
    ipAddress: actor.ipAddress,
  });
  // Departures without bookings disappear; booked ones stay, closed to new sales.
  return generateDepartures({ productId });
}

const blackoutSchema = z.object({ date: isoDate, reason: z.string().trim().max(200).default("") });

export async function addBlackout(actor: StaffActor, productId: string | null, raw: unknown) {
  authorize(actor, "availability:edit");
  const b = blackoutSchema.parse(raw);
  if (b.date < cairoDate(new Date())) throw new EditError("Choose today or a later date.");
  if (productId && !(await db.product.count({ where: { id: productId, deletedAt: null } })))
    throw new EditError("This product no longer exists.");
  const date = new Date(`${b.date}T00:00:00Z`);
  const clash = await db.blackoutDate.findFirst({ where: { productId, date } });
  if (clash) throw new EditError("This date is already closed.");
  const row = await db.blackoutDate.create({ data: { productId, date, reason: b.reason || null } });
  await audit({
    actorId: actor.userId,
    action: "availability.blackout.add",
    entityType: productId ? "Product" : "BlackoutDate",
    entityId: productId ?? row.id,
    after: { date: b.date, reason: b.reason },
    ipAddress: actor.ipAddress,
  });
}

export async function removeBlackout(actor: StaffActor, id: string) {
  authorize(actor, "availability:edit");
  const row = await db.blackoutDate.findUnique({ where: { id } });
  if (!row) return;
  await db.blackoutDate.delete({ where: { id } });
  await audit({
    actorId: actor.userId,
    action: "availability.blackout.remove",
    entityType: row.productId ? "Product" : "BlackoutDate",
    entityId: row.productId ?? id,
    before: { date: dateOnly(row.date) },
    ipAddress: actor.ipAddress,
  });
}

export async function listGlobalBlackouts(actor: StaffActor) {
  authorize(actor, "availability:view");
  const rows = await db.blackoutDate.findMany({
    where: { productId: null, date: { gte: new Date(`${cairoDate(new Date())}T00:00:00Z`) } },
    orderBy: { date: "asc" },
  });
  return rows.map((r) => ({ id: r.id, date: dateOnly(r.date), reason: r.reason ?? "" }));
}

/** Departures between two Cairo dates (inclusive), optionally for one product, with what is taken. */
export async function listDepartures(
  actor: StaffActor,
  filter: { from?: string; days?: number; productId?: string; forBookings?: boolean } = {},
) {
  // The bookings team sees the same list (read-only) under Upcoming departures.
  authorize(actor, filter.forBookings ? "booking:view" : "availability:view");
  const from = filter.from && /^\d{4}-\d{2}-\d{2}$/.test(filter.from) ? filter.from : cairoDate(new Date());
  const days = Math.min(Math.max(filter.days ?? 14, 1), 62);
  const to = addDays(from, days);
  const rows = await db.departure.findMany({
    where: {
      startsAt: { gte: new Date(`${addDays(from, -1)}T22:00:00Z`), lt: new Date(`${to}T00:00:00Z`) },
      ...(filter.productId ? { productId: filter.productId } : {}),
      product: { deletedAt: null },
    },
    orderBy: { startsAt: "asc" },
    take: 1000,
    select: {
      id: true,
      startsAt: true,
      capacity: true,
      seatsReserved: true,
      seatsHeld: true,
      status: true,
      isOverride: true,
      note: true,
      product: {
        select: { id: true, code: true, translations: { where: { locale: "en" }, select: { title: true } } },
      },
      _count: {
        select: {
          bookings: {
            where: { status: { in: ["PENDING", "AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] } },
          },
        },
      },
    },
  });
  return {
    from,
    to: addDays(to, -1),
    rows: rows
      .filter((d) => cairoDate(d.startsAt) >= from && cairoDate(d.startsAt) < to)
      .map((d) => ({
        id: d.id,
        date: cairoDate(d.startsAt),
        time: cairoTime(d.startsAt),
        capacity: d.capacity,
        reserved: d.seatsReserved,
        held: d.seatsHeld,
        left: Math.max(0, d.capacity - d.seatsReserved - d.seatsHeld),
        status: d.status,
        isOverride: d.isOverride,
        note: d.note ?? "",
        bookings: d._count.bookings,
        productId: d.product.id,
        productCode: d.product.code,
        productTitle: d.product.translations[0]?.title ?? d.product.code,
      })),
  };
}

const departureSchema = z.object({
  capacity: z.coerce.number().int().min(0).max(500),
  status: z.enum(["OPEN", "CLOSED"]),
  note: z.string().trim().max(500).default(""),
});

/** Changes one departure by hand. It becomes an override that rule changes leave alone. */
export async function updateDeparture(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "availability:edit");
  const input = departureSchema.parse(raw);
  const d = await db.departure.findUnique({
    where: { id },
    select: { capacity: true, status: true, seatsReserved: true, seatsHeld: true, productId: true },
  });
  if (!d) throw new EditError("This departure no longer exists.");
  // Conditional, so a booking made a moment ago can never be squeezed out.
  const n = await db.$executeRaw`
    UPDATE departure SET capacity = ${input.capacity}, status = ${input.status}, note = ${input.note || null}, isOverride = true
    WHERE id = ${id} AND seatsReserved + seatsHeld <= ${input.capacity}`;
  if (n === 0)
    throw new EditError(
      `Capacity cannot be lower than the ${d.seatsReserved + d.seatsHeld} place(s) already taken.`,
    );
  await audit({
    actorId: actor.userId,
    action: "availability.departure",
    entityType: "Departure",
    entityId: id,
    before: { capacity: d.capacity, status: d.status },
    after: { capacity: input.capacity, status: input.status },
    ipAddress: actor.ipAddress,
  });
}
