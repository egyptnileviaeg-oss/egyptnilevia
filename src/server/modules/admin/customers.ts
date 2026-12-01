import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { dateOnly } from "@/server/modules/booking/time";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Customer list and profile for staff (Phase 6). "Customers" are people with an account plus guests
 * who booked with an email address and no account; guests are listed from their bookings.
 */
const PAGE = 50;

export async function listCustomers(actor: StaffActor, filter: { q?: string; page?: number } = {}) {
  authorize(actor, "customer:view");
  const q = filter.q?.trim().slice(0, 120);
  const where: Prisma.UserWhereInput = {
    kind: "CUSTOMER",
    deletedAt: null,
    ...(q ? { OR: [{ email: { contains: q.toLowerCase() } }, { name: { contains: q } }] } : {}),
  };
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        status: true,
        preferredLocale: true,
        createdAt: true,
        customer: { select: { country: true } },
        _count: { select: { bookings: true } },
      },
    }),
    db.user.count({ where }),
  ]);
  return {
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    total,
    rows: rows.map((u) => ({ ...u, country: u.customer?.country ?? null, bookings: u._count.bookings })),
  };
}

export async function getCustomer(actor: StaffActor, id: string) {
  authorize(actor, "customer:view");
  const u = await db.user.findFirst({
    where: { id, kind: "CUSTOMER", deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      status: true,
      preferredLocale: true,
      twoFactorEnabled: true,
      createdAt: true,
      customer: { select: { phone: true, country: true, marketingConsentAt: true, notes: true } },
      bookings: {
        orderBy: { travelDate: "desc" },
        take: 100,
        select: {
          id: true,
          reference: true,
          status: true,
          travelDate: true,
          total: true,
          currency: true,
          seats: true,
          productSnapshot: true,
        },
      },
      supportTickets: {
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, reference: true, subject: true, status: true, createdAt: true },
      },
    },
  });
  if (!u) return null;
  const [enquiries, reviews] = await Promise.all([
    db.enquiry.findMany({
      where: { email: u.email },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, type: true, status: true, subject: true, createdAt: true },
    }),
    db.review.findMany({
      where: { customerId: u.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, rating: true, status: true, createdAt: true },
    }),
  ]);
  const spent = u.bookings
    .filter((b) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(b.status))
    .reduce((sum, b) => sum + Number(b.total.toFixed(2)) * 100, 0);
  return {
    ...u,
    staffNotes: u.customer?.notes ?? "",
    phone: u.customer?.phone ?? null,
    country: u.customer?.country ?? null,
    marketing: !!u.customer?.marketingConsentAt,
    confirmedValue: (spent / 100).toFixed(2),
    bookings: u.bookings.map((b) => ({
      ...b,
      travelDate: dateOnly(b.travelDate),
      total: b.total.toFixed(2),
      title: ((b.productSnapshot ?? {}) as { title?: string }).title ?? "",
    })),
    enquiries,
    reviews,
  };
}

/** Staff-only notes about a customer (never shown to the customer, left out of their data export). */
export async function saveCustomerNotes(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "customer:edit");
  const notes = z.string().trim().max(5000).parse(raw);
  const u = await db.user.findFirst({
    where: { id, kind: "CUSTOMER", deletedAt: null },
    select: { id: true },
  });
  if (!u) throw new Error("not found");
  await db.customerProfile.upsert({
    where: { userId: id },
    create: { userId: id, notes: notes || null },
    update: { notes: notes || null },
  });
  await audit({
    actorId: actor.userId,
    action: "customer.notes",
    entityType: "User",
    entityId: id,
    ipAddress: actor.ipAddress,
  });
}

/** Guests: emails that booked without an account, most recent first. */
export async function listGuestBookers(actor: StaffActor, filter: { q?: string } = {}) {
  authorize(actor, "customer:view");
  const q = filter.q?.trim().slice(0, 120);
  const rows = await db.booking.groupBy({
    by: ["contactEmail"],
    where: {
      customerId: null,
      ...(q
        ? { OR: [{ contactEmail: { contains: q.toLowerCase() } }, { contactName: { contains: q } }] }
        : {}),
    },
    _count: { _all: true },
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
    take: 50,
  });
  return rows.map((r) => ({
    email: r.contactEmail,
    bookings: r._count._all,
    lastBookedAt: r._max.createdAt,
  }));
}
