import "server-only";
import { db } from "@/server/db";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";

/**
 * A copy of everything the account holds about the customer, as JSON (data portability). Staff-only
 * fields (internal notes, audit entries) and secrets (password hashes, sessions, 2FA) are left out.
 */
export async function exportMyData(userId: string): Promise<Record<string, unknown> | null> {
  if (!(await consumeAll([`export:user:${userId}`], RATE_LIMITS.dataExport))) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      emailVerified: true,
      preferredLocale: true,
      twoFactorEnabled: true,
      createdAt: true,
      customer: { select: { phone: true, country: true, dateOfBirth: true, marketingConsentAt: true } },
      favorites: { select: { createdAt: true, product: { select: { code: true } } } },
      notifications: { select: { type: true, title: true, readAt: true, createdAt: true } },
      bookings: {
        select: {
          reference: true,
          status: true,
          travelDate: true,
          contactName: true,
          contactEmail: true,
          contactPhone: true,
          contactCountry: true,
          productSnapshot: true,
          currency: true,
          total: true,
          amountPaid: true,
          pickupDetails: true,
          customerNotes: true,
          createdAt: true,
          lines: { select: { kind: true, label: true, quantity: true, unitAmount: true, lineTotal: true } },
          travellers: { select: { fullName: true, paxType: true } },
          payments: { select: { method: true, status: true, amount: true, currency: true, paidAt: true } },
        },
      },
      supportTickets: {
        select: {
          reference: true,
          kind: true,
          subject: true,
          status: true,
          createdAt: true,
          messages: { select: { fromStaff: true, body: true, createdAt: true } },
        },
      },
    },
  });
  if (!user) return null;
  const reviews = await db.review.findMany({
    where: { OR: [{ customerId: userId }, ...(user.emailVerified ? [{ email: user.email }] : [])] },
    select: { rating: true, title: true, body: true, displayName: true, status: true, createdAt: true },
  });
  const newsletter = await db.newsletterSubscriber.findUnique({
    where: { email: user.email },
    select: { status: true, locale: true, consentAt: true, confirmedAt: true, unsubscribedAt: true },
  });
  return { exportedAt: new Date().toISOString(), account: user, reviews, newsletter };
}
