import "server-only";
import { env } from "@/server/env";

/**
 * True when a browser request comes from this site. Behind a proxy (Hostinger, Vercel) `request.url`
 * carries the internal address, so the Origin header is compared with the public host from
 * X-Forwarded-Host / Host and with APP_URL (D-063).
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set<string>([new URL(request.url).host]);
  const fwd = request.headers.get("x-forwarded-host");
  if (fwd) for (const h of fwd.split(",")) allowed.add(h.trim());
  const h = request.headers.get("host");
  if (h) allowed.add(h);
  try {
    allowed.add(new URL(env().APP_URL).host);
  } catch {}
  return allowed.has(host);
}
