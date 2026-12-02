import { NextResponse } from "next/server";
import { exportSubscribersCsv } from "@/server/modules/admin/marketing";
import { currentStaffActor } from "@/server/modules/auth/session";
import { AuthorizationError } from "@/server/modules/rbac/authorize";

/** `GET /api/dashboard/newsletter` — confirmed newsletter subscribers as CSV (marketing:view + customer:export). */
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  try {
    const csv = await exportSubscribersCsv(actor);
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(`﻿${csv}`, {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="newsletter-${stamp}.csv"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AuthorizationError)
      return NextResponse.json({ error: e.message }, { status: 403, headers });
    throw e;
  }
}
