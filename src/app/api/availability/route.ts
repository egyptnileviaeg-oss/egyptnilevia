import { NextResponse } from "next/server";
import { isLocale } from "@/i18n/config";
import { listAvailability } from "@/server/modules/booking";

/**
 * Bookable departures of a published product for a date range (at most 62 days), for the booking page.
 * `GET /api/availability?locale=en&product=<id>&from=YYYY-MM-DD&to=YYYY-MM-DD`. Never cached: places change.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = url.searchParams.get("locale") ?? "";
  const product = url.searchParams.get("product") ?? "";
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const headers = { "Cache-Control": "no-store" };
  if (!isLocale(locale)) return NextResponse.json({ error: "invalid" }, { status: 400, headers });
  const result = await listAvailability(locale, product, from, to);
  if (!result) return NextResponse.json({ error: "invalid" }, { status: 400, headers });
  return NextResponse.json(result, { headers });
}
