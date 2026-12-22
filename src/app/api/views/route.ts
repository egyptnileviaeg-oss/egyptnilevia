import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/server/env";
import { recordView, viewPayload } from "@/server/modules/analytics/collect";
import { COOKIE_SECONDS, STATS_COOKIE } from "@/server/modules/analytics/visitor";
import { getSession } from "@/server/modules/auth/session";
import { clientIp, userAgent } from "@/server/modules/security/request";
import { isSameOrigin } from "@/server/modules/security/same-origin";

const empty = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env().APP_URL.startsWith("https://"),
  path: "/api/views",
});

/**
 * `POST /api/views` — a page view from a browser that allowed statistics (D-073). Write only: it always
 * answers 204 without saying whether the view counted, and never returns any figures.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const text = await request.text();
  if (text.length > 4000) return new NextResponse(null, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const parsed = viewPayload.safeParse(json);
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  // Staff looking at the site are not visitors. Only signed-in browsers pay for this lookup.
  if (request.cookies.getAll().some((c) => c.name.includes("nlv.session_token"))) {
    const s = await getSession().catch(() => null);
    if (s?.user.kind === "STAFF") return empty();
  }
  const ownHosts = new Set([new URL(env().APP_URL).host, request.headers.get("host") ?? ""]);
  try {
    const { cookie } = await recordView(parsed.data, {
      cookie: request.cookies.get(STATS_COOKIE)?.value,
      ua: userAgent(request.headers),
      ip: clientIp(request.headers),
      ownHosts,
    });
    const res = empty();
    if (cookie) {
      const created = Number(JSON.parse(Buffer.from(cookie.split(".")[0]!, "base64url").toString()).c);
      const left = COOKIE_SECONDS - Math.floor((Date.now() - created) / 1000);
      res.cookies.set(STATS_COOKIE, cookie, { ...cookieOptions(), maxAge: Math.max(1, left) });
    }
    return res;
  } catch (e) {
    // Statistics must never disturb a visitor.
    console.error("page view not recorded", e);
    return empty();
  }
}

/** `DELETE /api/views` — statistics consent was withdrawn: forget this browser. */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const res = empty();
  res.cookies.set(STATS_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  return res;
}
