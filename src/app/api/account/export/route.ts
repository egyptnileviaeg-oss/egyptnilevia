import { NextResponse } from "next/server";
import { getSession } from "@/server/modules/auth/session";
import { exportMyData } from "@/server/modules/customer";

/**
 * `GET /api/account/export`: the signed-in customer's own data as a JSON download. The session decides
 * whose data it is; nothing in the request can name another account.
 */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const s = await getSession();
  if (!s || s.user.kind !== "CUSTOMER")
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });
  const data = await exportMyData(s.user.id);
  if (!data) return NextResponse.json({ error: "tooMany" }, { status: 429, headers });
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      ...headers,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="egypt-nilevia-data-${day}.json"`,
    },
  });
}
