import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { notify } from "@/server/modules/customer/notifications";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/** Review moderation (Phase 6). Only APPROVED reviews appear on the website. */
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "HIDDEN"] as const;
const PAGE = 30;

export async function listReviewsForStaff(
  actor: StaffActor,
  filter: { status?: string; page?: number } = {},
) {
  authorize(actor, "review:view");
  const status = STATUSES.find((s) => s === filter.status) ?? "PENDING";
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total, counts] = await Promise.all([
    db.review.findMany({
      where: { status },
      orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        rating: true,
        title: true,
        body: true,
        displayName: true,
        country: true,
        locale: true,
        status: true,
        createdAt: true,
        moderatedAt: true,
        rejectionReason: true,
        email: true,
        booking: { select: { id: true, reference: true, productSnapshot: true } },
        product: { select: { code: true, translations: { where: { locale: "en" }, select: { title: true } } } },
      },
    }),
    db.review.count({ where: { status } }),
    db.review.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    status,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<
      Record<(typeof STATUSES)[number], number>
    >,
    rows: rows.map((r) => ({
      ...r,
      product:
        ((r.booking?.productSnapshot ?? {}) as { title?: string }).title ??
        r.product.translations[0]?.title ??
        r.product.code,
      bookingId: r.booking?.id ?? null,
      reference: r.booking?.reference ?? null,
    })),
  };
}

const decisionSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED", "HIDDEN"]),
    reason: z.string().trim().max(1000).default(""),
  })
  .refine((d) => d.status !== "REJECTED" || d.reason.length >= 5, {
    message: "Say briefly why the review is rejected (the traveller is not shown this).",
  });

/** Approve, reject or hide a review. The traveller gets an in-app notice when it is approved or rejected. */
export async function moderateReview(actor: StaffActor, id: string, raw: unknown) {
  authorize(actor, "review:approve");
  const d = decisionSchema.parse(raw);
  const r = await db.review.findUnique({
    where: { id },
    select: { status: true, customerId: true, booking: { select: { reference: true } } },
  });
  if (!r) throw new ReviewModerationError("This review no longer exists.");
  if (r.status === d.status) return;
  await db.$transaction(async (tx) => {
    await tx.review.update({
      where: { id },
      data: {
        status: d.status,
        moderatedById: actor.userId,
        moderatedAt: new Date(),
        rejectionReason: d.status === "REJECTED" ? d.reason : null,
      },
    });
    if (r.customerId && r.booking && r.status === "PENDING" && d.status !== "HIDDEN")
      await notify(
        {
          userId: r.customerId,
          type: d.status === "APPROVED" ? "review.published" : "review.rejected",
          subject: r.booking.reference,
          link: "/customer/reviews",
        },
        tx,
      );
    await audit(
      {
        actorId: actor.userId,
        action: "review.moderate",
        entityType: "Review",
        entityId: id,
        before: { status: r.status },
        after: { status: d.status },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
}

export class ReviewModerationError extends Error {}
