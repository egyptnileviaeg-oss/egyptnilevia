import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/modules/auth/auth";
import { clientIp, RESOLVED_IP_HEADER } from "@/server/modules/security/request";

/**
 * Better Auth HTTP endpoints (email verification and reset links, plus its JSON API). Rate-limited in auth.ts
 * by the checked visitor address: anything a visitor sent in that header is replaced here.
 */
function withClientIp(request: Request): Request {
  const headers = new Headers(request.headers);
  const ip = clientIp(request.headers);
  if (ip) headers.set(RESOLVED_IP_HEADER, ip);
  else headers.delete(RESOLVED_IP_HEADER);
  return new Request(request, { headers });
}

export async function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(withClientIp(request));
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(withClientIp(request));
}
