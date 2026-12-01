import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { generateDepartures } from "@/server/modules/booking";
import { safeEqual } from "@/server/modules/security/tokens";

/**
 * Generates departures from availability rules for the booking horizon (D-009). Hostinger cron, daily:
 * `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://egyptnilevia.com/api/cron/departures`
 */
export async function POST(request: Request) {
  const secret = env().CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(given, secret))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await generateDepartures(), { headers: { "Cache-Control": "no-store" } });
}
