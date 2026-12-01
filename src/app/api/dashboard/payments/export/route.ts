import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { currentStaffActor } from "@/server/modules/auth/session";
import { exportPaymentsCsv } from "@/server/modules/payments";
import { AuthorizationError } from "@/server/modules/rbac/authorize";

/** `GET /api/dashboard/payments/export?from=YYYY-MM-DD&to=YYYY-MM-DD` — payments and refunds as CSV. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  const p = new URL(request.url).searchParams;
  try {
    const { filename, csv } = await exportPaymentsCsv(actor, {
      from: p.get("from") || undefined,
      to: p.get("to") || undefined,
    });
    return new NextResponse(`﻿${csv}`, {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AuthorizationError)
      return NextResponse.json({ error: e.message }, { status: 403, headers });
    if (e instanceof ZodError)
      return NextResponse.json({ error: "Check the dates." }, { status: 400, headers });
    throw e;
  }
}
