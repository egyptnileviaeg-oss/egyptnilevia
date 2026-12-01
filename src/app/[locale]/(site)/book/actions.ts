"use server";

import { headers } from "next/headers";
import { isLocale } from "@/i18n/config";
import { getSession } from "@/server/modules/auth/session";
import { createBooking, quoteSelection, type CreateResult, type QuoteResult } from "@/server/modules/booking";

/**
 * Booking page actions. The browser sends only choices (date, travellers, extras, details); the
 * server works out every price again and decides the booking's status.
 */
export async function quoteBookingAction(locale: string, selection: unknown): Promise<QuoteResult> {
  if (!isLocale(locale)) return { ok: false, error: "invalid" };
  return quoteSelection(locale, selection);
}

export async function createBookingAction(
  locale: string,
  input: unknown,
  honeypot?: string,
): Promise<CreateResult> {
  if (!isLocale(locale)) return { ok: false, error: "invalid" };
  const session = await getSession();
  return createBooking(locale, input, {
    headers: await headers(),
    customerId: session?.user.kind === "CUSTOMER" ? session.user.id : null,
    honeypot,
  });
}
