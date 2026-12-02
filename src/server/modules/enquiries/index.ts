import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/** Staff inbox for website enquiries (contact, product questions, tailor-made requests). */
export const ENQUIRY_STATUSES = ["NEW", "OPEN", "IN_PROGRESS", "REPLIED", "CONVERTED", "CLOSED"] as const;
export type EnquiryStatusValue = (typeof ENQUIRY_STATUSES)[number];
export const ENQUIRY_TYPES = ["CONTACT", "TAILOR_MADE", "BOOKING", "GENERAL"] as const;

const PAGE = 50;

export async function listEnquiries(
  actor: StaffActor,
  filter: { status?: string; type?: string; page?: number; assigned?: string; q?: string } = {},
) {
  authorize(actor, "enquiry:view");
  const status = ENQUIRY_STATUSES.find((s) => s === filter.status);
  const type = ENQUIRY_TYPES.find((s) => s === filter.type);
  const assigned = filter.assigned === "me" ? actor.userId : filter.assigned === "none" ? null : undefined;
  const q = filter.q?.trim().slice(0, 100);
  const where = {
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
    ...(assigned !== undefined ? { assignedToId: assigned } : {}),
    ...(q
      ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { subject: { contains: q } }] }
      : {}),
  };
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total, counts] = await Promise.all([
    db.enquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        type: true,
        status: true,
        name: true,
        email: true,
        subject: true,
        locale: true,
        createdAt: true,
        assignedToId: true,
      },
    }),
    db.enquiry.count({ where }),
    db.enquiry.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<
      Record<EnquiryStatusValue, number>
    >,
  };
}

export async function getEnquiry(actor: StaffActor, id: string) {
  authorize(actor, "enquiry:view");
  const e = await db.enquiry.findUnique({
    where: { id },
    include: {
      product: { select: { code: true, type: true } },
      notes: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!e) return null;
  const authorIds = [
    ...new Set([...e.notes.map((n) => n.authorId), ...(e.assignedToId ? [e.assignedToId] : [])]),
  ];
  const authors = await db.user.findMany({
    where: { id: { in: authorIds } },
    select: { id: true, name: true },
  });
  const names = new Map(authors.map((a) => [a.id, a.name]));
  // Opening a new enquiry marks it as seen.
  if (e.status === "NEW" && actor.permissions.has("enquiry:edit")) {
    await db.enquiry.update({ where: { id }, data: { status: "OPEN" } });
    e.status = "OPEN";
  }
  const converted = e.convertedBookingId
    ? await db.booking.findUnique({
        where: { id: e.convertedBookingId },
        select: { id: true, reference: true },
      })
    : null;
  return {
    ...e,
    assignedName: e.assignedToId ? (names.get(e.assignedToId) ?? "Former staff member") : null,
    converted,
    notes: e.notes.map((n) => ({ ...n, author: names.get(n.authorId) ?? "Former staff member" })),
  };
}

export async function setEnquiryStatus(actor: StaffActor, id: string, status: string) {
  authorize(actor, "enquiry:edit");
  const next = z.enum(ENQUIRY_STATUSES).parse(status);
  await db.$transaction(async (tx) => {
    const before = await tx.enquiry.findUniqueOrThrow({ where: { id }, select: { status: true } });
    if (before.status === next) return;
    await tx.enquiry.update({ where: { id }, data: { status: next } });
    await audit(
      {
        actorId: actor.userId,
        action: "enquiry.set_status",
        entityType: "Enquiry",
        entityId: id,
        before: { status: before.status },
        after: { status: next },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export async function addEnquiryNote(actor: StaffActor, id: string, body: string) {
  authorize(actor, "enquiry:edit");
  const text = z
    .string()
    .trim()
    .min(1, "Write a note first.")
    .max(5000, "Notes are limited to 5,000 characters.")
    .parse(body);
  await db.$transaction(async (tx) => {
    await tx.enquiry.findUniqueOrThrow({ where: { id }, select: { id: true } });
    const note = await tx.enquiryNote.create({ data: { enquiryId: id, authorId: actor.userId, body: text } });
    await audit(
      {
        actorId: actor.userId,
        action: "enquiry.add_note",
        entityType: "Enquiry",
        entityId: id,
        after: { noteId: note.id },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export class EnquiryError extends Error {}

/** Gives the enquiry to one staff member (or nobody). */
export async function assignEnquiry(actor: StaffActor, id: string, staffId: string | null) {
  authorize(actor, "enquiry:assign");
  const e = await db.enquiry.findUnique({ where: { id }, select: { assignedToId: true, status: true } });
  if (!e) throw new EnquiryError("This enquiry no longer exists.");
  if (staffId) {
    const ok = await db.staffProfile.count({
      where: { userId: staffId, suspendedAt: null, user: { status: "ACTIVE" } },
    });
    if (!ok) throw new EnquiryError("Choose an active staff member.");
  }
  await db.$transaction(async (tx) => {
    await tx.enquiry.update({
      where: { id },
      data: { assignedToId: staffId, ...(staffId && e.status === "NEW" ? { status: "OPEN" } : {}) },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "enquiry.assign",
        entityType: "Enquiry",
        entityId: id,
        before: { assignedToId: e.assignedToId },
        after: { assignedToId: staffId },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

/** Active staff who can handle enquiries, for the assignment menu. */
export async function enquiryHandlers(actor: StaffActor) {
  authorize(actor, "enquiry:assign");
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
        r.role.permissions.some((x) => x.permission === "*" || x.permission === "enquiry:view"),
      ),
    )
    .map((p) => ({ id: p.user.id, name: p.user.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Links a booking made from this enquiry: the enquiry becomes CONVERTED and the booking remembers where
 * it came from. Called right after a staff booking is created from the enquiry.
 */
export async function convertEnquiry(actor: StaffActor, id: string, bookingId: string) {
  authorize(actor, "enquiry:convert");
  const e = await db.enquiry.findUnique({
    where: { id },
    select: { status: true, convertedBookingId: true },
  });
  if (!e) throw new EnquiryError("This enquiry no longer exists.");
  if (e.convertedBookingId) throw new EnquiryError("This enquiry already led to a booking.");
  const b = await db.booking.findUnique({ where: { id: bookingId }, select: { enquiryId: true } });
  if (!b) throw new EnquiryError("This booking no longer exists.");
  if (b.enquiryId) throw new EnquiryError("This booking already belongs to another enquiry.");
  await db.$transaction(async (tx) => {
    await tx.enquiry.update({ where: { id }, data: { status: "CONVERTED", convertedBookingId: bookingId } });
    await tx.booking.update({ where: { id: bookingId }, data: { enquiryId: id } });
    await audit(
      {
        actorId: actor.userId,
        action: "enquiry.convert",
        entityType: "Enquiry",
        entityId: id,
        before: { status: e.status },
        after: { status: "CONVERTED", bookingId },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}
