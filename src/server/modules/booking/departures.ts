import "server-only";
import { db } from "@/server/db";
import { expandRule, isBookable, seatsLeft } from "./availability";
import { getBookingSettings } from "./settings";
import { addDays, cairoDate, cairoTime, dateOnly, isDate } from "./time";

/**
 * Turns availability rules into departure rows for the booking horizon (D-009). Safe to run repeatedly:
 * existing departures are kept, staff overrides are never touched, capacity follows the rule only when
 * the places already taken still fit, and unused departures that no rule offers any more are removed.
 */
export async function generateDepartures(opts: { productId?: string; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const { horizonDays } = await getBookingSettings();
  const from = cairoDate(now);
  const to = addDays(from, horizonDays);
  const products = await db.product.findMany({
    where: { deletedAt: null, ...(opts.productId ? { id: opts.productId } : {}) },
    select: { id: true, availabilityRules: { where: { active: true } } },
  });
  let created = 0;
  let updated = 0;
  let removed = 0;
  for (const product of products) {
    const wanted = new Map<number, { ruleId: string; capacity: number; startsAt: Date }>();
    for (const rule of product.availabilityRules) {
      const slots = expandRule(
        {
          ...rule,
          dateFrom: rule.dateFrom ? dateOnly(rule.dateFrom) : null,
          dateTo: rule.dateTo ? dateOnly(rule.dateTo) : null,
        },
        from,
        to,
      );
      // Where two rules offer the same time, the first rule keeps it.
      for (const s of slots)
        if (s.startsAt > now && !wanted.has(s.startsAt.getTime())) {
          wanted.set(s.startsAt.getTime(), {
            ruleId: rule.id,
            capacity: rule.capacity,
            startsAt: s.startsAt,
          });
        }
    }
    const existing = await db.departure.findMany({
      where: { productId: product.id, startsAt: { gt: now } },
      select: {
        id: true,
        ruleId: true,
        startsAt: true,
        capacity: true,
        seatsReserved: true,
        seatsHeld: true,
        isOverride: true,
        status: true,
        _count: { select: { bookings: true, holds: true } },
      },
    });
    const byTime = new Map(existing.map((d) => [d.startsAt.getTime(), d]));
    const toCreate = [...wanted.values()].filter((w) => !byTime.has(w.startsAt.getTime()));
    if (toCreate.length > 0) {
      const r = await db.departure.createMany({
        data: toCreate.map((w) => ({
          productId: product.id,
          ruleId: w.ruleId,
          startsAt: w.startsAt,
          capacity: w.capacity,
        })),
        skipDuplicates: true,
      });
      created += r.count;
    }
    for (const d of existing) {
      if (d.isOverride) continue;
      const w = wanted.get(d.startsAt.getTime());
      if (w) {
        if (d.ruleId === w.ruleId && d.capacity !== w.capacity) {
          // Conditional, so a booking made a moment ago can never be squeezed out by a lower capacity.
          const n = await db.$executeRaw`
            UPDATE departure SET capacity = ${w.capacity}
            WHERE id = ${d.id} AND isOverride = false AND seatsReserved + seatsHeld <= ${w.capacity}`;
          updated += n;
        }
        continue;
      }
      if (d.seatsReserved === 0 && d.seatsHeld === 0 && d._count.bookings === 0 && d._count.holds === 0) {
        removed += (
          await db.departure.deleteMany({
            where: { id: d.id, seatsReserved: 0, seatsHeld: 0, bookings: { none: {} }, holds: { none: {} } },
          })
        ).count;
      } else if (d.status === "OPEN") {
        // Travellers are already booked: keep the departure for them but stop new sales.
        await db.departure.update({ where: { id: d.id }, data: { status: "CLOSED" } });
        updated++;
      }
    }
  }
  return { products: products.length, created, updated, removed };
}

/** Cairo dates closed by a blackout for this product or for all products. */
export async function blackoutDates(productId: string, from: string, to: string): Promise<Set<string>> {
  const rows = await db.blackoutDate.findMany({
    where: {
      OR: [{ productId }, { productId: null }],
      date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) },
    },
    select: { date: true },
  });
  return new Set(rows.map((r) => dateOnly(r.date)));
}

export type BookableDeparture = { id: string; date: string; time: string; seatsLeft: number };

/** Departures a visitor can book between two Cairo dates (inclusive). */
export async function listBookableDepartures(
  product: { id: string; cutoffHours: number },
  from: string,
  to: string,
  now = new Date(),
): Promise<BookableDeparture[]> {
  const rows = await db.departure.findMany({
    where: {
      productId: product.id,
      status: "OPEN",
      startsAt: {
        gt: now,
        gte: new Date(`${addDays(from, -1)}T00:00:00Z`),
        lt: new Date(`${addDays(to, 2)}T00:00:00Z`),
      },
    },
    orderBy: { startsAt: "asc" },
  });
  const blackouts = await blackoutDates(product.id, addDays(from, -1), addDays(to, 1));
  return rows
    .filter((d) => {
      const day = cairoDate(d.startsAt);
      return day >= from && day <= to && isBookable(d, { cutoffHours: product.cutoffHours, blackouts, now });
    })
    .map((d) => ({
      id: d.id,
      date: cairoDate(d.startsAt),
      time: cairoTime(d.startsAt),
      seatsLeft: seatsLeft(d),
    }));
}

/** Whether the product sells fixed departures (it has an active availability rule or open departures). */
export async function usesDepartures(productId: string, now = new Date()): Promise<boolean> {
  const [rules, open] = await Promise.all([
    db.availabilityRule.count({ where: { productId, active: true } }),
    db.departure.count({ where: { productId, status: "OPEN", startsAt: { gt: now } } }),
  ]);
  return rules > 0 || open > 0;
}

/**
 * Public availability for one published product (used by the booking page). Returns null for an
 * unknown product or a bad range; ranges are capped so one request cannot scan the whole horizon.
 */
export async function listAvailability(
  locale: string,
  productId: string,
  from: string,
  to: string,
  now = new Date(),
) {
  if (
    !/^[a-z0-9]{1,32}$/i.test(productId) ||
    !isDate(from) ||
    !isDate(to) ||
    to < from ||
    addDays(from, 62) < to
  )
    return null;
  const p = await db.product.findFirst({
    where: {
      id: productId,
      status: "PUBLISHED",
      deletedAt: null,
      translations: { some: { locale, status: "PUBLISHED" } },
    },
    select: { id: true, cutoffHours: true },
  });
  if (!p) return null;
  return { departures: await listBookableDepartures(p, from, to, now) };
}
