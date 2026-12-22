import "server-only";
import { env } from "@/server/env";

/** Header that carries the checked visitor address to Better Auth (set by `/api/auth/*`, never by visitors). */
export const RESOLVED_IP_HEADER = "x-nlv-client-ip";

/** The addresses in the proxy header, left to right: what the visitor claims first, our own proxies last. */
export function forwardedChain(headers: Headers): string[] {
  const raw = headers.get(env().CLIENT_IP_HEADER) ?? headers.get("x-real-ip") ?? "";
  return raw
    .split(",")
    .map((x) => x.trim().slice(0, 64))
    .filter(Boolean);
}

/**
 * Client IP from the proxy header, for rate limits and login history. Visitors can send this header
 * themselves and proxies append to it, so only the entries added by our own proxies can be trusted:
 * TRUSTED_PROXY_HOPS says how many there are, and the address is read that many places from the end.
 * While it is not set the first entry is used, which a visitor can fake (Settings → System health warns).
 */
export function clientIp(headers: Headers): string | null {
  const chain = forwardedChain(headers);
  const hops = env().TRUSTED_PROXY_HOPS;
  return (hops ? (chain[chain.length - hops] ?? chain[0]) : chain[0]) ?? null;
}

export function userAgent(headers: Headers): string | null {
  return headers.get("user-agent")?.slice(0, 500) ?? null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
