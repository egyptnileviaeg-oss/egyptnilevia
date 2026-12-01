import { NextResponse } from "next/server";
import { currentStaffActor } from "@/server/modules/auth/session";
import { exportBookingsCsv } from "@/server/modules/booking";
import { AuthorizationError } from "@/server/modules/rbac/authorize";

/** `GET /api/dashboard/bookings/export?…` — the bookings list with the same filters, as CSV. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  const p = new URL(request.url).searchParams;
  const get = (k: string) => p.get(k) ?? undefined;
  try {
    const csv = await exportBookingsCsv(actor, {
      status: get("status"),
      q: get("q"),
      from: get("from"),
      to: get("to"),
      productId: get("product"),
      departureId: get("departure"),
      assigned: get("assigned"),
      source: get("source"),
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(`﻿${csv}`, {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bookings-${stamp}.csv"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AuthorizationError)
      return NextResponse.json({ error: e.message }, { status: 403, headers });
    throw e;
  }
}
