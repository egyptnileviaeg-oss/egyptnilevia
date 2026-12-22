import { localeInfo, type Locale } from "@/i18n/config";
import { formatMoney, interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";

export function intlLocale(locale: Locale) {
  return localeInfo[locale].hreflang;
}

export function durationLabel(
  t: Messages,
  p: { durationMinutes: number | null; durationDays: number | null },
): string | null {
  if (p.durationDays && p.durationDays > 1) return interpolate(t.site.durationDays, { count: p.durationDays });
  if (p.durationMinutes != null) {
    const h = Math.floor(p.durationMinutes / 60);
    const m = p.durationMinutes % 60;
    if (h === 0) return interpolate(t.site.durationMinutes, { count: m });
    return m === 0
      ? interpolate(t.site.durationHours, { count: h })
      : interpolate(t.site.durationHoursMinutes, { hours: h, minutes: m });
  }
  if (p.durationDays === 1) return t.site.durationDay;
  return null;
}

export function money(amount: string, currency: string, locale: Locale) {
  return formatMoney(amount, currency, intlLocale(locale));
}

export function formatDate(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "long", timeZone: "Africa/Cairo" }).format(
    new Date(iso),
  );
}

export function countLabel(t: Messages, count: number) {
  return count === 1 ? t.site.experiencesOne : interpolate(t.site.experiencesCount, { count });
}

/** The company's standard terms (legal/refunds-and-cancellation), shown when a product has no terms of its own. */
export const FREE_CANCELLATION_HOURS = 48;
export function standardCancellationTerms(t: Messages, durationDays: number | null): string[] {
  const c = t.product.cancelTerms;
  return durationDays && durationDays > 1
    ? [c.multiFree, c.multiSteps, c.parts, c.weCancel]
    : [interpolate(c.dayFree, { hours: FREE_CANCELLATION_HOURS }), c.parts, c.weCancel, c.how];
}
