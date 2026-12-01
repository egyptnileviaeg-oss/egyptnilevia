import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { BOOKING_STATUSES, type BookingStatus } from "./status";
import { cairoTime, dateOnly } from "./time";

/** Dashboard reads for bookings: lists with filters, one booking, assignment choices (Phase 6). */
const PAGE = 50;

export type BookingFilter = {
  status?: string;
  q?: string;
  page?: number;
  from?: string;
  to?: string;
  productId?: string;
  departureId?: string;
  assigned?: string; // "me", "none" or a staff id
  source?: string;
};

const isoDay = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

/**
 * Who may see which bookings: `booking:view` sees all; `booking:view_own` (sales agents) sees only the
 * bookings assigned to them, which includes every booking they created in the dashboard.
 */
function scope(actor: StaffActor): Prisma.BookingWhereInput {
  if (hasPermission(actor.permissions, "booking:view")) return {};
  authorize(actor, "booking:view_own");
  return { assignedStaffId: actor.userId };
}

export function bookingWhere(actor: StaffActor, filter: BookingFilter): Prisma.BookingWhereInput {
  const status = BOOKING_STATUSES.find((s) => s === filter.status);
  const q = filter.q?.trim().slice(0, 120);
  const from = isoDay(filter.from);
  const to = isoDay(filter.to);
  const assigned =
    filter.assigned === "me"
      ? actor.userId
      : filter.assigned === "none"
        ? null
        : filter.assigned?.slice(0, 32) || undefined;
  return {
    AND: [
      scope(actor),
      status ? { status } : {},
      from || to
        ? {
            travelDate: {
              ...(from ? { gte: new Date(`${from}T00:00:00Z`) } : {}),
              ...(to ? { lte: new Date(`${to}T00:00:00Z`) } : {}),
            },
          }
        : {},
      filter.productId ? { productId: filter.productId.slice(0, 32) } : {},
      filter.departureId ? { departureId: filter.departureId.slice(0, 32) } : {},
      assigned !== undefined ? { assignedStaffId: assigned } : {},
      filter.source === "web" || filter.source === "dashboard" ? { source: filter.source } : {},
      q
        ? {
            OR: [
              { reference: { contains: q.toUpperCase() } },
              { contactEmail: { contains: q.toLowerCase() } },
              { contactName: { contains: q } },
            ],
          }
        : {},
    ],
  };
}

export async function listBookings(actor: StaffActor, filter: BookingFilter = {}) {
  const where = bookingWhere(actor, filter);
  const page = Math.max(1, filter.page ?? 1);
  const withoutStatus = { ...filter, status: undefined };
  const [rows, total, counts] = await Promise.all([
    db.booking.findMany({
      where,
      orderBy:
        filter.from || filter.to || filter.departureId
          ? [{ travelDate: "asc" }, { createdAt: "asc" }]
          : { createdAt: "desc" },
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
        source: true,
        assignedStaffId: true,
        productSnapshot: true,
      },
    }),
    db.booking.count({ where }),
    db.booking.groupBy({ by: ["status"], where: bookingWhere(actor, withoutStatus), _count: { _all: true } }),
  ]);
  const staff = await staffNames(rows.flatMap((r) => (r.assignedStaffId ? [r.assignedStaffId] : [])));
  return {
    rows: rows.map((r) => {
      const snap = (r.productSnapshot ?? {}) as { title?: string; startTime?: string | null };
      return {
        ...r,
        travelDate: dateOnly(r.travelDate),
        startTime: snap.startTime ?? null,
        total: r.total.toFixed(2),
        title: snap.title ?? "",
        assignedTo: r.assignedStaffId ? (staff.get(r.assignedStaffId) ?? "Former staff member") : null,
      };
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<
      Record<BookingStatus, number>
    >,
  };
}

async function staffNames(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const users = await db.user.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, name: true },
  });
  return new Map(users.map((u) => [u.id, u.name]));
}

/** Active staff who can work on bookings, for the assignment menu. */
export async function assignableStaff(actor: StaffActor) {
  authorize(actor, "booking:edit");
  const profiles = await db.staffProfile.findMany({
    where: { suspendedAt: null, user: { status: "ACTIVE" } },
    select: {
      user: { select: { id: true, name: true } },
      roles: { select: { role: { select: { permissions: { select: { permission: true } } } } } },
    },
  });
  return profiles
    .filter((p) =>
      p.roles.some((r) =>
        r.role.permissions.some((x) => x.permission === "*" || x.permission.startsWith("booking:")),
      ),
    )
    .map((p) => ({ id: p.user.id, name: p.user.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getBookingForStaff(actor: StaffActor, id: string) {
  const b = await db.booking.findFirst({
    where: { AND: [{ id }, scope(actor)] },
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
      ...(b.assignedStaffId ? [b.assignedStaffId] : []),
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
    assignedName: b.assignedStaffId ? (names.get(b.assignedStaffId) ?? "Former staff member") : null,
    events: b.events.map((e) => ({
      ...e,
      actor: e.actorId ? (names.get(e.actorId) ?? "Former staff member") : "System",
    })),
    notes: b.notes.map((n) => ({ ...n, author: names.get(n.authorId) ?? "Former staff member" })),
  };
}

/** Pickup points of one product, for the booking edit form. */
export async function productPickupPoints(actor: StaffActor, productId: string) {
  authorize(actor, "booking:edit");
  return db.pickupPoint.findMany({
    where: { productId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

/** The id behind a reference, if the actor may see that booking. */
export async function bookingIdByReference(actor: StaffActor, reference: string) {
  const b = await db.booking.findFirst({
    where: { AND: [{ reference }, scope(actor)] },
    select: { id: true },
  });
  return b?.id ?? null;
}

/** What the staff booking form offers: published products, and an enquiry to start from. */
export async function staffBookingOptions(actor: StaffActor, enquiryId?: string) {
  authorize(actor, "booking:create");
  const products = await db.product.findMany({
    where: { status: "PUBLISHED", deletedAt: null, translations: { some: { status: "PUBLISHED" } } },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      bookingMode: true,
      translations: { where: { status: "PUBLISHED" }, select: { locale: true, title: true } },
      pickupPoints: { orderBy: { name: "asc" }, select: { id: true, name: true } },
    },
  });
  const enquiry =
    enquiryId && hasPermission(actor.permissions, "enquiry:convert")
      ? await db.enquiry.findFirst({
          where: { id: enquiryId, convertedBookingId: null },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            country: true,
            locale: true,
            productId: true,
            subject: true,
          },
        })
      : null;
  return { products, enquiry };
}
