import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/server/env";

/**
 * Pay links (D-054): `/{locale}/pay/{reference}?k={token}`. The token is an HMAC of the booking
 * reference, so the link in the traveller's email opens the payment page without an account, and a
 * reference alone (printed on vouchers) is not enough to see or pay a booking.
 */
export function payToken(reference: string): string {
  return createHmac("sha256", env().BETTER_AUTH_SECRET)
    .update(`pay:${reference}`)
    .digest("base64url")
    .slice(0, 24);
}

export function checkPayToken(reference: string, token: unknown): boolean {
  if (typeof token !== "string" || token.length !== 24) return false;
  const a = Buffer.from(payToken(reference));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function payPath(locale: string, reference: string): string {
  return `/${locale}/pay/${reference}?k=${payToken(reference)}`;
}

export function payUrl(locale: string, reference: string): string {
  return new URL(payPath(locale, reference), env().APP_URL).toString();
}
