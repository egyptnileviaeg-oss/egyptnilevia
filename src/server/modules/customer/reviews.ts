import "server-only";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { COUNTRY_CODES } from "@/lib/countries";
import { db } from "@/server/db";
import { dateOnly } from "@/server/modules/booking/time";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { notify } from "./notifications";

/**
 * Reviews from the customer area: only the customer who made a booking, only once the trip is completed, and one
 * review per booking (unique `bookingId`). Reviews wait for moderation before they are published.
 */
export async function listReviewable(userId: string) {
  const rows = await db.booking.findMany({
    where: { customerId: userId, status: "COMPLETED", review: null },
    orderBy: { travelDate: "desc" },
    select: { reference: true, travelDate: true, productSnapshot: true },
    take: 50,
  });
  return rows.map((r) => ({
    reference: r.reference,
    travelDate: dateOnly(r.travelDate),
    title: ((r.productSnapshot ?? {}) as { title?: string }).title ?? "",
  }));
}

export async function listMyReviews(userId: string) {
  const rows = await db.review.findMany({
    where: { customerId: userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      rating: true,
      title: true,
      body: true,
      status: true,
      createdAt: true,
      booking: { select: { reference: true, productSnapshot: true } },
    },
  });
  return rows.map((r) => ({
    ...r,
    reference: r.booking?.reference ?? "",
    product: ((r.booking?.productSnapshot ?? {}) as { title?: string }).title ?? "",
  }));
}

const reviewSchema = z.object({
  bookingReference: z.string().trim().toUpperCase(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(200).optional().default(""),
  body: z.string().trim().min(20).max(4000),
  displayName: z.string().trim().min(2).max(120),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || COUNTRY_CODES.includes(v))
    .optional()
    .default(""),
});

export type ReviewError = "invalid" | "notEligible" | "tooMany";

export async function submitReview(
  userId: string,
  locale: Locale,
  raw: unknown,
): Promise<{ ok: true } | { ok: false; error: ReviewError; field?: string }> {
  const parsed = reviewSchema.safeParse(raw);
  if (!parsed.success)
    return { ok: false, error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const r = parsed.data;
  if (!(await consumeAll([`review:user:${userId}`], RATE_LIMITS.review)))
    return { ok: false, error: "tooMany" };
  const booking = await db.booking.findFirst({
    where: { reference: r.bookingReference, customerId: userId, status: "COMPLETED" },
    select: { id: true, productId: true, review: { select: { id: true } } },
  });
  if (!booking || booking.review) return { ok: false, error: "notEligible" };
  try {
    await db.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          bookingId: booking.id,
          productId: booking.productId,
          customerId: userId,
          displayName: r.displayName,
          country: r.country || null,
          rating: r.rating,
          title: r.title || null,
          body: r.body,
          locale,
          status: "PENDING",
        },
      });
      await notify(
        { userId, type: "review.received", subject: r.bookingReference, link: "/customer/reviews" },
        tx,
      );
    });
  } catch (e) {
    // Two submissions at once: the unique booking id lets only one through.
    if ((e as { code?: string }).code === "P2002") return { ok: false, error: "notEligible" };
    throw e;
  }
  return { ok: true };
}
