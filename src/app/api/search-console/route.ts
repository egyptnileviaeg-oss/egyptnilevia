import { NextResponse } from "next/server";
import { getSiteIntegrations } from "@/server/modules/public";

/**
 * Serves the Google Search Console HTML verification file named in Settings → Integrations (D-062).
 * The proxy rewrites `/google….html` here.
 */
export async function GET(request: Request) {
  const file = new URL(request.url).searchParams.get("file");
  const { gscFile } = await getSiteIntegrations();
  if (!file || !gscFile || file !== gscFile) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(`google-site-verification: ${gscFile}`, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
