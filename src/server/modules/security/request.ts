import "server-only";
import { env } from "@/server/env";

/** Best-effort client IP from the proxy header (first hop). Used for rate limits and login history only. */
export function clientIp(headers: Headers): string | null {
  const raw = headers.get(env().CLIENT_IP_HEADER) ?? headers.get("x-real-ip");
  const first = raw?.split(",")[0]?.trim();
  return first ? first.slice(0, 64) : null;
}

export function userAgent(headers: Headers): string | null {
  return headers.get("user-agent")?.slice(0, 500) ?? null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
