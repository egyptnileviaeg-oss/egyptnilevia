import { NextResponse } from "next/server";
import { contentReportCsv, readFilters, SORTS, type Sort } from "@/server/modules/analytics/reports";
import { currentStaffActor } from "@/server/modules/auth/session";
import { AuthorizationError } from "@/server/modules/rbac/authorize";

/** `GET /api/dashboard/website-analytics?range=30d&type=tour&sort=most` — the content report as CSV (staff only). */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const f = readFilters(sp);
  const sort: Sort = sp.sort && Object.hasOwn(SORTS, sp.sort) ? (sp.sort as Sort) : "most";
  try {
    const csv = await contentReportCsv(actor, f, sort);
    return new NextResponse(`\uFEFF${csv}`, {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="content-views-${f.from}-to-${f.to}.csv"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AuthorizationError) return NextResponse.json({ error: e.message }, { status: 403, headers });
    throw e;
  }
}
