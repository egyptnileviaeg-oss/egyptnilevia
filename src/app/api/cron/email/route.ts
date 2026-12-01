import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { retryPendingEmails } from "@/server/modules/email/outbox";
import { safeEqual } from "@/server/modules/security/tokens";

/**
 * Retries unsent transactional email (D-029). Hostinger cron calls this every 5 minutes:
 * `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://egyptnilevia.com/api/cron/email`
 */
export async function POST(request: Request) {
  const secret = env().CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(given, secret))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await retryPendingEmails(), { headers: { "Cache-Control": "no-store" } });
}
