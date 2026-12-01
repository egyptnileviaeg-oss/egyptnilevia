import "server-only";
import { db, type Tx } from "@/server/db";

/**
 * In-app notifications for customers with an account. A notification stores its type, a subject
 * (a booking or request reference) and a link; the page words it in the language the customer is
 * reading in, so changing language later never leaves old notices in another language.
 */
export const NOTIFICATION_TYPES = [
  "booking.confirmed",
  "booking.request",
  "booking.awaiting",
  "booking.cancelled",
  "payment.received",
  "payment.paid",
  "payment.rejected",
  "payment.refunded",
  "support.reply",
  "review.received",
  "review.published",
  "review.rejected",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export async function notify(
  input: { userId: string; type: NotificationType; subject: string; link: string },
  tx: Tx = db,
): Promise<void> {
  await tx.notification.create({
    data: {
      userId: input.userId,
      channel: "IN_APP",
      type: input.type,
      title: input.subject.slice(0, 200),
      body: "",
      link: input.link.slice(0, 500),
    },
  });
}

const PAGE = 30;

export async function listMyNotifications(userId: string, page = 1) {
  const p = Math.max(1, Math.floor(page));
  const [rows, total] = await Promise.all([
    db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: (p - 1) * PAGE,
      take: PAGE,
      select: { id: true, type: true, title: true, link: true, readAt: true, createdAt: true },
    }),
    db.notification.count({ where: { userId } }),
  ]);
  return { rows, page: p, pages: Math.max(1, Math.ceil(total / PAGE)) };
}

export function unreadCount(userId: string) {
  return db.notification.count({ where: { userId, readAt: null } });
}

/** Marks one of the user's own notifications read; another user's id changes nothing. */
export async function markRead(userId: string, id: string) {
  await db.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
}

export async function markAllRead(userId: string) {
  await db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
