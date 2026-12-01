import "server-only";
import { db } from "@/server/db";

/**
 * Booking settings, stored in `company_setting` so staff can change them without a deploy
 * (the settings screen arrives with the dashboard in Phase 6). Defaults apply when a key is missing.
 */
export type BookingSettings = {
  /** When true, instantly bookable products wait for payment before they are confirmed (D-041). */
  requirePrepayment: boolean;
  /** Hours an unpaid booking keeps its places before it is cancelled. */
  paymentHoldHours: number;
  /** Hours a booking request keeps its places while the team checks it. */
  requestHoldHours: number;
  /** How many days ahead departures are generated from availability rules. */
  horizonDays: number;
  /** Address that receives new-booking notices (falls back to the enquiry address). */
  staffEmail: string | null;
};

export const BOOKING_SETTING_DEFAULTS: Omit<BookingSettings, "staffEmail"> = {
  requirePrepayment: false,
  paymentHoldHours: 24,
  requestHoldHours: 48,
  horizonDays: 400,
};

const KEYS = {
  requirePrepayment: "booking.requirePrepayment",
  paymentHoldHours: "booking.paymentHoldHours",
  requestHoldHours: "booking.requestHoldHours",
  horizonDays: "booking.horizonDays",
} as const;

const positive = (v: unknown, fallback: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v > 0 && v <= max ? v : fallback;
const address = (v: unknown) => (typeof v === "string" && v.includes("@") ? v : null);

export async function getBookingSettings(): Promise<BookingSettings> {
  const rows = await db.companySetting.findMany({
    where: {
      key: { in: [...Object.values(KEYS), "notifications.bookingEmail", "notifications.enquiryEmail"] },
    },
  });
  const v = (key: string) => rows.find((r) => r.key === key)?.value;
  const d = BOOKING_SETTING_DEFAULTS;
  return {
    requirePrepayment:
      typeof v(KEYS.requirePrepayment) === "boolean"
        ? (v(KEYS.requirePrepayment) as boolean)
        : d.requirePrepayment,
    paymentHoldHours: positive(v(KEYS.paymentHoldHours), d.paymentHoldHours, 24 * 30),
    requestHoldHours: positive(v(KEYS.requestHoldHours), d.requestHoldHours, 24 * 30),
    horizonDays: positive(v(KEYS.horizonDays), d.horizonDays, 730),
    staffEmail: address(v("notifications.bookingEmail")) ?? address(v("notifications.enquiryEmail")),
  };
}
