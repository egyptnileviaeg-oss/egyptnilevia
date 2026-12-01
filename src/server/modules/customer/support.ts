import "server-only";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { audit } from "@/server/modules/audit/audit";
import { newReference } from "@/server/modules/booking/reference";
import { getBookingSettings } from "@/server/modules/booking/settings";
import { ACTIVE_STATUSES } from "@/server/modules/booking/status";
import { renderStaffSupportNotice, renderSupportReply } from "@/server/modules/email/customer-templates";
import { queueEmail } from "@/server/modules/email/outbox";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { notify } from "./notifications";

/**
 * Support requests between a signed-in customer and the team (D-044). Customers only ever reach
 * their own requests: every customer query filters by `customerId`.
 */
export const TICKET_KINDS = ["GENERAL", "BOOKING", "CANCELLATION", "DELETION"] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];
export const TICKET_STATUSES = ["NEW", "OPEN", "IN_PROGRESS", "REPLIED", "CLOSED"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export type SupportError =
  "invalid" | "tooMany" | "bookingNotFound" | "notCancellable" | "alreadyOpen" | "notFound";

const body = z.string().trim().min(10).max(5000);
const createSchema = z.object({
  kind: z.enum(TICKET_KINDS),
  subject: z.string().trim().min(3).max(200).optional(),
  body,
  bookingReference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^NLV-[0-9A-Z]{4}-[0-9A-Z]{4}$/)
    .optional(),
});

async function staffNotice(reference: string, kind: string, ticketId: string, isNew: boolean) {
  const { staffEmail } = await getBookingSettings();
  if (!staffEmail) return;
  await queueEmail({
    to: staffEmail,
    templateKey: isNew ? "support.staff_new" : "support.staff_reply",
    ...renderStaffSupportNotice({
      reference,
      kind,
      isNew,
      url: new URL(`/dashboard/support/${ticketId}`, env().APP_URL).toString(),
    }),
  });
}

export async function createTicket(
  user: { id: string },
  locale: Locale,
  raw: unknown,
  fallbackSubject: (kind: TicketKind, bookingRef: string | null) => string,
): Promise<{ ok: true; reference: string } | { ok: false; error: SupportError }> {
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const input = parsed.data;
  if ((input.kind === "BOOKING" || input.kind === "CANCELLATION") && !input.bookingReference) {
    return { ok: false, error: "invalid" };
  }
  if (input.kind === "GENERAL" && !input.subject) return { ok: false, error: "invalid" };
  if (!(await consumeAll([`support:user:${user.id}`], RATE_LIMITS.support)))
    return { ok: false, error: "tooMany" };

  let bookingId: string | null = null;
  if (input.bookingReference) {
    const b = await db.booking.findFirst({
      where: { reference: input.bookingReference, customerId: user.id },
      select: { id: true, status: true },
    });
    if (!b) return { ok: false, error: "bookingNotFound" };
    if (input.kind === "CANCELLATION" && !(ACTIVE_STATUSES as readonly string[]).includes(b.status)) {
      return { ok: false, error: "notCancellable" };
    }
    bookingId = b.id;
  }
  // One open cancellation request per booking, and one open deletion request per account.
  if (input.kind === "CANCELLATION" || input.kind === "DELETION") {
    const open = await db.supportTicket.findFirst({
      where: {
        customerId: user.id,
        kind: input.kind,
        status: { not: "CLOSED" },
        ...(input.kind === "CANCELLATION" ? { bookingId } : {}),
      },
      select: { id: true },
    });
    if (open) return { ok: false, error: "alreadyOpen" };
  }

  let reference = newReference("SUP");
  while (await db.supportTicket.findUnique({ where: { reference }, select: { id: true } })) {
    reference = newReference("SUP");
  }
  const subject = (input.subject ?? fallbackSubject(input.kind, input.bookingReference ?? null)).slice(
    0,
    200,
  );
  const ticket = await db.supportTicket.create({
    data: {
      reference,
      customerId: user.id,
      bookingId,
      kind: input.kind,
      subject,
      locale,
      messages: { create: { authorId: user.id, fromStaff: false, body: input.body } },
    },
  });
  await staffNotice(reference, input.kind, ticket.id, true).catch((e) => console.error(e));
  return { ok: true, reference };
}

export async function listMyTickets(userId: string) {
  return db.supportTicket.findMany({
    where: { customerId: userId },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
    select: {
      id: true,
      reference: true,
      kind: true,
      subject: true,
      status: true,
      lastMessageAt: true,
      createdAt: true,
      booking: { select: { reference: true } },
    },
  });
}

export async function getMyTicket(userId: string, reference: string) {
  const ref = reference.trim().toUpperCase();
  if (!/^SUP-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(ref)) return null;
  return db.supportTicket.findFirst({
    where: { reference: ref, customerId: userId },
    include: {
      booking: { select: { reference: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, fromStaff: true, body: true, createdAt: true },
      },
    },
  });
}

export async function replyToMyTicket(
  userId: string,
  reference: string,
  raw: unknown,
): Promise<{ ok: true } | { ok: false; error: SupportError }> {
  const text = body.safeParse(raw);
  if (!text.success) return { ok: false, error: "invalid" };
  const ticket = await getMyTicket(userId, reference);
  if (!ticket) return { ok: false, error: "notFound" };
  if (!(await consumeAll([`support:user:${userId}`], RATE_LIMITS.support)))
    return { ok: false, error: "tooMany" };
  const now = new Date();
  await db.supportTicket.update({
    where: { id: ticket.id },
    data: {
      // A customer reply puts a closed or answered request back in the team's queue.
      status: "OPEN",
      lastMessageAt: now,
      messages: { create: { authorId: userId, fromStaff: false, body: text.data, createdAt: now } },
    },
  });
  await staffNotice(ticket.reference, ticket.kind, ticket.id, false).catch((e) => console.error(e));
  return { ok: true };
}

// ───────────── Staff side (dashboard) ─────────────

const PAGE = 50;

export async function listTicketsForStaff(
  actor: StaffActor,
  filter: { status?: string; q?: string; page?: number } = {},
) {
  authorize(actor, "support:view");
  const status = TICKET_STATUSES.find((s) => s === filter.status);
  const q = filter.q?.trim().slice(0, 120);
  const where = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q.toUpperCase() } },
            { subject: { contains: q } },
            { customer: { email: { contains: q.toLowerCase() } } },
          ],
        }
      : {}),
  };
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total, counts] = await Promise.all([
    db.supportTicket.findMany({
      where,
      orderBy: { lastMessageAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        reference: true,
        kind: true,
        subject: true,
        status: true,
        lastMessageAt: true,
        customer: { select: { name: true } },
        booking: { select: { reference: true } },
      },
    }),
    db.supportTicket.count({ where }),
    db.supportTicket.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<
      Record<TicketStatus, number>
    >,
  };
}

export async function getTicketForStaff(actor: StaffActor, id: string) {
  authorize(actor, "support:view");
  const t = await db.supportTicket.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, email: true, preferredLocale: true } },
      booking: { select: { id: true, reference: true, status: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!t) return null;
  const staffIds = [...new Set(t.messages.filter((m) => m.fromStaff && m.authorId).map((m) => m.authorId!))];
  const names = new Map(
    (await db.user.findMany({ where: { id: { in: staffIds } }, select: { id: true, name: true } })).map(
      (u) => [u.id, u.name],
    ),
  );
  return {
    ...t,
    messages: t.messages.map((m) => ({
      ...m,
      author: m.fromStaff ? (names.get(m.authorId ?? "") ?? "Former staff member") : t.customer.name,
    })),
  };
}

export type StaffTicketResult = { ok: true } | { ok: false; error: "notFound" | "invalid" | "notAllowed" };

export async function staffReply(actor: StaffActor, id: string, raw: unknown): Promise<StaffTicketResult> {
  authorize(actor, "support:reply");
  const text = body.safeParse(raw);
  if (!text.success) return { ok: false, error: "invalid" };
  const t = await db.supportTicket.findUnique({
    where: { id },
    select: { id: true, reference: true, subject: true, customerId: true, locale: true },
  });
  if (!t) return { ok: false, error: "notFound" };
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.supportTicket.update({
      where: { id },
      data: {
        status: "REPLIED",
        lastMessageAt: now,
        messages: { create: { authorId: actor.userId, fromStaff: true, body: text.data, createdAt: now } },
      },
    });
    await notify(
      {
        userId: t.customerId,
        type: "support.reply",
        subject: t.reference,
        link: `/customer/support/${t.reference}`,
      },
      tx,
    );
    await audit(
      {
        actorId: actor.userId,
        action: "support.reply",
        entityType: "SupportTicket",
        entityId: id,
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
  const customer = await db.user.findUnique({
    where: { id: t.customerId },
    select: { email: true, preferredLocale: true },
  });
  if (customer) {
    const locale = customer.preferredLocale || t.locale;
    await queueEmail({
      to: customer.email,
      templateKey: "support.reply",
      ...renderSupportReply({
        locale,
        reference: t.reference,
        subject: t.subject,
        url: new URL(`/${locale}/customer/support/${t.reference}`, env().APP_URL).toString(),
      }),
    }).catch((e) => console.error(e));
  }
  return { ok: true };
}

export async function setTicketStatus(
  actor: StaffActor,
  id: string,
  raw: unknown,
): Promise<StaffTicketResult> {
  authorize(actor, "support:reply");
  const status = z.enum(TICKET_STATUSES).safeParse(raw);
  if (!status.success) return { ok: false, error: "invalid" };
  const t = await db.supportTicket.findUnique({ where: { id }, select: { status: true } });
  if (!t) return { ok: false, error: "notFound" };
  await db.$transaction(async (tx) => {
    await tx.supportTicket.update({ where: { id }, data: { status: status.data } });
    await audit(
      {
        actorId: actor.userId,
        action: "support.status",
        entityType: "SupportTicket",
        entityId: id,
        before: { status: t.status },
        after: { status: status.data },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
  return { ok: true };
}
