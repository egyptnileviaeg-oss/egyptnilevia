import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { runBookingJobs } from "@/server/modules/booking";
import { publishScheduledArticles } from "@/server/modules/cms/documents";
import { CONTENT_TAG } from "@/server/modules/public";
import { revalidateTag } from "next/cache";
import { safeEqual } from "@/server/modules/security/tokens";

/**
 * Releases expired holds, cancels unpaid bookings past their deadline and moves bookings to
 * In progress / Completed as their dates pass (D-029 pattern), and publishes scheduled articles (Phase 7). Hostinger cron, every 5 minutes:
 * `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://egyptnilevia.com/api/cron/bookings`
 */
export async function POST(request: Request) {
  const secret = env().CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(given, secret))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const bookings = await runBookingJobs();
  const articlesPublished = await publishScheduledArticles();
  if (articlesPublished) revalidateTag(CONTENT_TAG, "max");
  return NextResponse.json({ ...bookings, articlesPublished }, { headers: { "Cache-Control": "no-store" } });
}
