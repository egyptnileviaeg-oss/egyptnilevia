import { NextResponse } from "next/server";
import {
  bookingReportCsv,
  readPeriod,
  REPORT_GROUPS,
  type ReportGroup,
} from "@/server/modules/admin/reports";
import { currentStaffActor } from "@/server/modules/auth/session";
import { AuthorizationError } from "@/server/modules/rbac/authorize";

/** `GET /api/dashboard/reports?group=product&basis=booked&from=…&to=…` — a booking report as CSV. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  const p = new URL(request.url).searchParams;
  const group = (REPORT_GROUPS as readonly string[]).includes(p.get("group") ?? "")
    ? (p.get("group") as ReportGroup)
    : "product";
  const basis = p.get("basis") === "travel" ? "travel" : "booked";
  const period = readPeriod({ from: p.get("from") ?? undefined, to: p.get("to") ?? undefined });
  try {
    const csv = await bookingReportCsv(actor, period, group, basis);
    return new NextResponse(`﻿${csv}`, {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bookings-by-${group}-${period.from}-to-${period.to}.csv"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AuthorizationError)
      return NextResponse.json({ error: e.message }, { status: 403, headers });
    throw e;
  }
}
