import "server-only";
import { db } from "@/server/db";
import { listAuditEntries } from "@/server/modules/audit/queries";
import { addDays, cairoDate, cairoTime } from "@/server/modules/booking/time";
import { mediaUrl } from "@/server/modules/media/urls";
import { type StaffActor } from "@/server/modules/rbac/authorize";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { bookingReport, type Period } from "./reports";

/**
 * Read-only extras for the Overview page (D-061): daily series and change against the previous
 * period of the same length, the next booked departures with their cover photo, and recent activity.
 * Every figure comes from the database; sections the actor may not see are left out.
 */
export async function overviewExtras(actor: StaffActor, period: Period) {
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(actor.permissions, p);
  const [trend, departures, activity] = await Promise.all([
    can("report:view") ? series(actor, period) : undefined,
    can("booking:view") ? nextDepartures() : undefined,
    can("audit:view") ? listAuditEntries(actor, 6) : undefined,
  ]);
  return {
    trend,
    departures,
    activity: activity?.map((a) => ({
      id: a.id,
      at: a.at,
      action: a.action,
      entityType: a.entityType,
      who: a.actor?.name ?? "System",
    })),
  };
}

const span = (p: Period) =>
  Math.round((Date.parse(`${p.to}T00:00:00Z`) - Date.parse(`${p.from}T00:00:00Z`)) / 864e5) + 1;

async function series(actor: StaffActor, period: Period) {
  const days = span(period);
  const prev = { from: addDays(period.from, -days), to: addDays(period.from, -1) };
  const [now, before] = await Promise.all([
    bookingReport(actor, period, "day", "booked"),
    bookingReport(actor, prev, "day", "booked"),
  ]);
  const byDay = new Map(now.rows.map((r) => [r.key, r]));
  const points = Array.from({ length: days }, (_, i) => {
    const day = addDays(period.from, i);
    const r = byDay.get(day);
    return {
      day,
      bookings: r?.bookings ?? 0,
      travellers: r?.travellers ?? 0,
      cancelled: r?.cancelled ?? 0,
      value: Number(r?.value ?? 0),
    };
  });
  const change = (a: number, b: number) => (b === 0 ? null : Math.round(((a - b) / b) * 100));
  return {
    points,
    change: {
      bookings: change(now.totals.bookings, before.totals.bookings),
      travellers: change(now.totals.travellers, before.totals.travellers),
      value: change(Number(now.totals.value), Number(before.totals.value)),
    },
  };
}

async function nextDepartures() {
  const today = cairoDate(new Date());
  const rows = await db.departure.findMany({
    where: {
      startsAt: { gte: new Date(), lt: new Date(`${addDays(today, 30)}T00:00:00Z`) },
      product: { deletedAt: null },
      bookings: { some: { status: { in: ["PENDING", "AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] } } },
    },
    orderBy: { startsAt: "asc" },
    take: 4,
    select: {
      id: true,
      startsAt: true,
      seatsReserved: true,
      capacity: true,
      status: true,
      product: {
        select: {
          code: true,
          translations: { where: { locale: "en" }, select: { title: true } },
          coverAsset: { select: { storageKey: true, bucket: true } },
        },
      },
    },
  });
  return rows.map((d) => ({
    id: d.id,
    date: cairoDate(d.startsAt),
    time: cairoTime(d.startsAt),
    title: d.product.translations[0]?.title ?? d.product.code,
    image: mediaUrl(d.product.coverAsset),
    guests: d.seatsReserved,
    capacity: d.capacity,
    status: d.status,
  }));
}
