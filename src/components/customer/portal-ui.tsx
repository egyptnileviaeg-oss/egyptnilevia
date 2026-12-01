import Link from "next/link";
import type { ReactNode } from "react";
import { intlLocale } from "@/components/public/format";
import { StatusPill, type StatusTone } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";

/** Shared pieces of the customer portal pages (server components). */
export function PortalTitle({ title, intro, action }: { title: string; intro?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-display-md text-navy-900">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-grey-700">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

export const panel = "border border-grey-200 bg-white p-6 sm:p-8";

const BOOKING_TONES: Record<string, StatusTone> = {
  PENDING: "warning",
  AWAITING_PAYMENT: "warning",
  CONFIRMED: "success",
  IN_PROGRESS: "info",
  COMPLETED: "neutral",
  CANCELLED: "danger",
  REFUNDED: "neutral",
};

export function BookingStatus({ status, label }: { status: string; label: string }) {
  return <StatusPill tone={BOOKING_TONES[status] ?? "neutral"}>{label}</StatusPill>;
}

const TICKET_TONES: Record<string, StatusTone> = {
  NEW: "info",
  OPEN: "info",
  IN_PROGRESS: "warning",
  REPLIED: "success",
  CONVERTED: "success",
  CLOSED: "neutral",
};

export function TicketStatus({ status, label }: { status: string; label: string }) {
  return <StatusPill tone={TICKET_TONES[status] ?? "neutral"}>{label}</StatusPill>;
}

/** A calendar date stored as "YYYY-MM-DD". */
export function dayLabel(iso: string, locale: Locale, style: "long" | "medium" | "full" = "long") {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: style, timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/** A moment, shown in Cairo time (where the trips take place). */
export function momentLabel(d: Date, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  }).format(d);
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-navy-900 underline underline-offset-2 hover:text-navy-700">
      {children}
    </Link>
  );
}
