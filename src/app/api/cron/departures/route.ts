import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { purgeOldPageViews } from "@/server/modules/analytics/retention";
import { clearExpiredRateLimits } from "@/server/modules/security/rate-limit";
import { generateDepartures } from "@/server/modules/booking";
import { safeEqual } from "@/server/modules/security/tokens";

/**
 * Generates departures from availability rules for the booking horizon (D-009). Hostinger cron, daily:
 * `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://egyptnilevia.com/api/cron/departures`
 * Also deletes website-analytics rows past the retention period (D-075), so no extra cron job is needed.
 */
export async function POST(request: Request) {
  const secret = env().CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(given, secret))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const departures = await generateDepartures();
  const pageViewsDeleted = await purgeOldPageViews().catch((e) => {
    console.error("page view clean-up failed", e);
    return null;
  });
  await clearExpiredRateLimits().catch((e) => console.error("[rate limit cleanup]", e));
  return NextResponse.json({ ...departures, pageViewsDeleted }, { headers: { "Cache-Control": "no-store" } });
}
