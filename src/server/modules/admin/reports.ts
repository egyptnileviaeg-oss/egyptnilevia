import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { addDays, cairoDate } from "@/server/modules/booking/time";
import { toCsv } from "@/server/modules/booking/staff-edit";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { hasPermission } from "@/server/modules/rbac/permissions";

/**
 * Overview figures and booking reports (Phase 6), all computed from the database on request.
 * "Booking value" is the total of bookings that are confirmed, in progress or completed; payments
 * received are reported once online and manual payments are recorded (Phase 9).
 */
const VALUE_STATUSES = ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] as const;
const OPEN_STATUSES = ["PENDING", "AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] as const;

export type Period = { from: string; to: string };

/** Cairo calendar dates, inclusive; defaults to the last 30 days. At most two years. */
export function readPeriod(raw: { from?: string; to?: string }, defaultDays = 30): Period {
  const ok = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const today = cairoDate(new Date());
  let to = ok(raw.to) ?? today;
  let from = ok(raw.from) ?? addDays(to, -(defaultDays - 1));
  if (from > to) [from, to] = [to, from];
  if (addDays(from, 731) < to) from = addDays(to, -730);
  return { from, to };
}

/** UTC instants for the start of `from` and the end of `to` in Cairo (UTC+2 or +3 in summer). */
function instants(p: Period) {
  // Cairo is never more than 3 hours ahead of UTC; widen by 3 hours, then filter exactly in SQL by Cairo date.
  return { gte: new Date(`${addDays(p.from, -1)}T21:00:00Z`), lt: new Date(`${addDays(p.to, 1)}T00:00:00Z`) };
}

const cairoDay = (d: Date) => cairoDate(d);

export async function overviewMetrics(actor: StaffActor, period: Period) {
  authorize(actor, "dashboard:view");
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(actor.permissions, p);
  const today = cairoDate(new Date());
  const range = instants(period);
  const out: {
    bookings?: {
      made: number;
      travellers: number;
      byStatus: Record<string, number>;
      pending: number;
      upcoming7: number;
      departures7: number;
    };
    value?: { booked: string; average: string; currency: "USD" };
    enquiries?: { received: number; open: number; unassigned: number };
    reviews?: { pending: number; average: string | null; published: number };
    topProducts?: { title: string; bookings: number; value: string }[];
  } = {};
  if (can("booking:view")) {
    const made = (
      await db.booking.findMany({
        where: { createdAt: range },
        select: {
          status: true,
          seats: true,
          total: true,
          createdAt: true,
          productId: true,
          productSnapshot: true,
        },
      })
    ).filter((b) => cairoDay(b.createdAt) >= period.from && cairoDay(b.createdAt) <= period.to);
    const byStatus: Record<string, number> = {};
    for (const b of made) byStatus[b.status] = (byStatus[b.status] ?? 0) + 1;
    const [pending, upcoming7, departures7] = await Promise.all([
      db.booking.count({ where: { status: "PENDING" } }),
      db.booking.count({
        where: {
          status: { in: [...OPEN_STATUSES] },
          travelDate: {
            gte: new Date(`${today}T00:00:00Z`),
            lte: new Date(`${addDays(today, 6)}T00:00:00Z`),
          },
        },
      }),
      db.departure.count({
        where: {
          startsAt: { gte: new Date(), lt: new Date(`${addDays(today, 7)}T00:00:00Z`) },
          bookings: { some: { status: { in: [...OPEN_STATUSES] } } },
        },
      }),
    ]);
    out.bookings = {
      made: made.length,
      travellers: made.reduce((s, b) => s + b.seats, 0),
      byStatus,
      pending,
      upcoming7,
      departures7,
    };
    if (can("report:view")) {
      const valued = made.filter((b) => (VALUE_STATUSES as readonly string[]).includes(b.status));
      const cents = valued.reduce((s, b) => s + Math.round(Number(b.total.toFixed(2)) * 100), 0);
      out.value = {
        booked: (cents / 100).toFixed(2),
        average: valued.length ? (cents / valued.length / 100).toFixed(2) : "0.00",
        currency: "USD",
      };
      const top = new Map<string, { title: string; bookings: number; cents: number }>();
      for (const b of valued) {
        const t = top.get(b.productId) ?? {
          title: ((b.productSnapshot ?? {}) as { title?: string }).title ?? "",
          bookings: 0,
          cents: 0,
        };
        t.bookings++;
        t.cents += Math.round(Number(b.total.toFixed(2)) * 100);
        top.set(b.productId, t);
      }
      out.topProducts = [...top.values()]
        .sort((a, b) => b.cents - a.cents)
        .slice(0, 5)
        .map((t) => ({ title: t.title, bookings: t.bookings, value: (t.cents / 100).toFixed(2) }));
    }
  }
  if (can("enquiry:view")) {
    const [received, open, unassigned] = await Promise.all([
      db.enquiry
        .findMany({ where: { createdAt: range }, select: { createdAt: true } })
        .then(
          (r) =>
            r.filter((e) => cairoDay(e.createdAt) >= period.from && cairoDay(e.createdAt) <= period.to)
              .length,
        ),
      db.enquiry.count({ where: { status: { in: ["NEW", "OPEN", "IN_PROGRESS"] } } }),
      db.enquiry.count({ where: { status: { in: ["NEW", "OPEN", "IN_PROGRESS"] }, assignedToId: null } }),
    ]);
    out.enquiries = { received, open, unassigned };
  }
  if (can("review:view")) {
    const [pending, agg] = await Promise.all([
      db.review.count({ where: { status: "PENDING" } }),
      db.review.aggregate({ where: { status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } }),
    ]);
    out.reviews = {
      pending,
      average: agg._avg.rating ? agg._avg.rating.toFixed(1) : null,
      published: agg._count._all,
    };
  }
  return out;
}

export const REPORT_GROUPS = ["product", "month", "day", "source", "language", "country", "status"] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];
export const REPORT_BASES = ["booked", "travel"] as const;

type ReportRow = {
  key: string;
  label: string;
  bookings: number;
  travellers: number;
  value: string;
  cancelled: number;
};

/**
 * Bookings grouped one way, for bookings made (or travelling) in the period. Value counts only
 * confirmed, in-progress and completed bookings; cancellations are counted separately.
 */
export async function bookingReport(
  actor: StaffActor,
  period: Period,
  group: ReportGroup,
  basis: "booked" | "travel",
) {
  authorize(actor, "report:view");
  const where: Prisma.BookingWhereInput =
    basis === "travel"
      ? { travelDate: { gte: new Date(`${period.from}T00:00:00Z`), lte: new Date(`${period.to}T00:00:00Z`) } }
      : { createdAt: instants(period) };
  const rows = await db.booking.findMany({
    where,
    select: {
      status: true,
      seats: true,
      total: true,
      createdAt: true,
      travelDate: true,
      productId: true,
      productSnapshot: true,
      source: true,
      locale: true,
      contactCountry: true,
    },
  });
  const inPeriod =
    basis === "travel"
      ? rows
      : rows.filter((b) => cairoDay(b.createdAt) >= period.from && cairoDay(b.createdAt) <= period.to);
  const map = new Map<string, ReportRow & { cents: number }>();
  for (const b of inPeriod) {
    const day = basis === "travel" ? b.travelDate.toISOString().slice(0, 10) : cairoDay(b.createdAt);
    const snap = (b.productSnapshot ?? {}) as { title?: string; code?: string };
    const [key, label] =
      group === "product"
        ? [b.productId, snap.title ? `${snap.title} (${snap.code ?? ""})` : b.productId]
        : group === "month"
          ? [day.slice(0, 7), day.slice(0, 7)]
          : group === "day"
            ? [day, day]
            : group === "source"
              ? [b.source, b.source === "dashboard" ? "By staff" : "Website"]
              : group === "language"
                ? [b.locale, b.locale.toUpperCase()]
                : group === "country"
                  ? [b.contactCountry ?? "", b.contactCountry ?? "Not given"]
                  : [b.status, b.status];
    const r = map.get(key) ?? {
      key,
      label,
      bookings: 0,
      travellers: 0,
      value: "0.00",
      cancelled: 0,
      cents: 0,
    };
    r.bookings++;
    r.travellers += b.seats;
    if ((VALUE_STATUSES as readonly string[]).includes(b.status))
      r.cents += Math.round(Number(b.total.toFixed(2)) * 100);
    if (b.status === "CANCELLED" || b.status === "REFUNDED") r.cancelled++;
    map.set(key, r);
  }
  const list = [...map.values()].map(({ cents, ...r }) => ({ ...r, value: (cents / 100).toFixed(2), cents }));
  list.sort((a, b) =>
    group === "month" || group === "day"
      ? a.key.localeCompare(b.key)
      : b.cents - a.cents || b.bookings - a.bookings,
  );
  const totals = list.reduce(
    (t, r) => ({
      bookings: t.bookings + r.bookings,
      travellers: t.travellers + r.travellers,
      cents: t.cents + r.cents,
      cancelled: t.cancelled + r.cancelled,
    }),
    { bookings: 0, travellers: 0, cents: 0, cancelled: 0 },
  );
  return {
    rows: list.map((r) => ({
      key: r.key,
      label: r.label,
      bookings: r.bookings,
      travellers: r.travellers,
      cancelled: r.cancelled,
      value: r.value,
    })),
    totals: {
      bookings: totals.bookings,
      travellers: totals.travellers,
      cancelled: totals.cancelled,
      value: (totals.cents / 100).toFixed(2),
    },
  };
}

export async function bookingReportCsv(
  actor: StaffActor,
  period: Period,
  group: ReportGroup,
  basis: "booked" | "travel",
) {
  authorize(actor, "report:export");
  const r = await bookingReport(actor, period, group, basis);
  await audit({
    actorId: actor.userId,
    action: "report.export",
    entityType: "Report",
    entityId: `bookings-by-${group}`,
    after: { ...period, basis },
    ipAddress: actor.ipAddress,
  });
  return toCsv(
    [
      group === "product" ? "Product" : group[0].toUpperCase() + group.slice(1),
      "Bookings",
      "Travellers",
      "Cancelled",
      "Booking value (USD)",
    ],
    [
      ...r.rows.map((x) => [x.label, x.bookings, x.travellers, x.cancelled, x.value]),
      ["Total", r.totals.bookings, r.totals.travellers, r.totals.cancelled, r.totals.value],
    ],
  );
}
