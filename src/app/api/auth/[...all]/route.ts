import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/modules/auth/auth";

/** Better Auth HTTP endpoints (email verification and reset links, plus its JSON API). Rate-limited in auth.ts. */
export async function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
