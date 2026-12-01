import "server-only";
import { db } from "@/server/db";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { BOOKING_STATUSES, type BookingStatus } from "./status";
import { cairoTime, dateOnly } from "./time";

/** Dashboard reads for bookings (the full bookings module grows in Phase 6). */
const PAGE = 50;

export async function listBookings(
  actor: StaffActor,
  filter: { status?: string; q?: string; page?: number } = {},
) {
  authorize(actor, "booking:view");
  const status = BOOKING_STATUSES.find((s) => s === filter.status);
  const q = filter.q?.trim().slice(0, 120);
  const where = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q.toUpperCase() } },
            { contactEmail: { contains: q.toLowerCase() } },
            { contactName: { contains: q } },
          ],
        }
      : {}),
  };
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total, counts] = await Promise.all([
    db.booking.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        reference: true,
        status: true,
        contactName: true,
        travelDate: true,
        seats: true,
        total: true,
        currency: true,
        createdAt: true,
        productSnapshot: true,
      },
    }),
    db.booking.count({ where }),
    db.booking.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      travelDate: dateOnly(r.travelDate),
      total: r.total.toString(),
      title: ((r.productSnapshot ?? {}) as { title?: string }).title ?? "",
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<
      Record<BookingStatus, number>
    >,
  };
}

export async function getBookingForStaff(actor: StaffActor, id: string) {
  authorize(actor, "booking:view");
  const b = await db.booking.findUnique({
    where: { id },
    include: {
      lines: true,
      travellers: true,
      events: { orderBy: { at: "asc" } },
      notes: { orderBy: { createdAt: "asc" } },
      departure: { select: { startsAt: true, capacity: true, seatsReserved: true, seatsHeld: true } },
      pickupPoint: { select: { name: true } },
      holds: { where: { releasedAt: null }, select: { expiresAt: true } },
      coupon: { select: { code: true } },
    },
  });
  if (!b) return null;
  const people = [
    ...new Set([
      ...b.notes.map((n) => n.authorId),
      ...b.events.flatMap((e) => (e.actorId ? [e.actorId] : [])),
    ]),
  ];
  const names = new Map(
    (await db.user.findMany({ where: { id: { in: people } }, select: { id: true, name: true } })).map((u) => [
      u.id,
      u.name,
    ]),
  );
  const snap = (b.productSnapshot ?? {}) as { title?: string; code?: string; startTime?: string | null };
  return {
    ...b,
    title: snap.title ?? "",
    code: snap.code ?? "",
    startTime: b.departure ? cairoTime(b.departure.startsAt) : (snap.startTime ?? null),
    travelDate: dateOnly(b.travelDate),
    holdExpiresAt: b.holds[0]?.expiresAt ?? null,
    events: b.events.map((e) => ({
      ...e,
      actor: e.actorId ? (names.get(e.actorId) ?? "Former staff member") : "System",
    })),
    notes: b.notes.map((n) => ({ ...n, author: names.get(n.authorId) ?? "Former staff member" })),
  };
}
