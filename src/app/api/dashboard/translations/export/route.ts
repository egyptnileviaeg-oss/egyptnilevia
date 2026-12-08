import { NextResponse } from "next/server";
import { currentStaffActor } from "@/server/modules/auth/session";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { exportTranslations } from "@/server/modules/cms/translation-io";
import { AuthorizationError } from "@/server/modules/rbac/authorize";

/** `GET /api/dashboard/translations/export?locale=de` — tour, excursion and stop texts as a CSV to translate. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  const locale = new URL(request.url).searchParams.get("locale") ?? "";
  try {
    const csv = await exportTranslations(actor, locale);
    return new NextResponse(`﻿${csv}`, {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="translations-${locale}-${new Date().toISOString().slice(0, 10)}.csv"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AuthorizationError) return NextResponse.json({ error: e.message }, { status: 403, headers });
    if (e instanceof EditError) return NextResponse.json({ error: e.message }, { status: 400, headers });
    throw e;
  }
}
