import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { runBookingJobs } from "@/server/modules/booking";
import { safeEqual } from "@/server/modules/security/tokens";

/**
 * Releases expired holds, cancels unpaid bookings past their deadline and moves bookings to
 * In progress / Completed as their dates pass (D-029 pattern). Hostinger cron, every 5 minutes:
 * `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://egyptnilevia.com/api/cron/bookings`
 */
export async function POST(request: Request) {
  const secret = env().CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(given, secret))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await runBookingJobs(), { headers: { "Cache-Control": "no-store" } });
}
