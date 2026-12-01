import { addDays, cairoDate, cairoTime, cairoToUtc, isDate, isTime, weekday } from "./time";

/**
 * Availability rules and departures (D-009). Pure helpers live here; the database work is in
 * `departures.ts`, so rule expansion and the bookability check are unit tested without a database.
 */

export type RuleInput = {
  id: string;
  kind: "WEEKLY" | "DATE_RANGE" | "SPECIFIC_DATES";
  daysOfWeek: unknown;
  dateFrom: string | null;
  dateTo: string | null;
  specificDates: unknown;
  startTimes: unknown;
  capacity: number;
};

export type Slot = { date: string; time: string; startsAt: Date };

const numbers = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6) : [];
const strings = (v: unknown, ok: (s: string) => boolean) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && ok(x)))].sort() : [];

/** Every Cairo date and start time a rule offers between `from` and `to` (inclusive, "YYYY-MM-DD"). */
export function expandRule(rule: RuleInput, from: string, to: string): Slot[] {
  const times = strings(rule.startTimes, isTime);
  if (times.length === 0 || rule.capacity < 1) return [];
  const start = rule.dateFrom && rule.dateFrom > from ? rule.dateFrom : from;
  const end = rule.dateTo && rule.dateTo < to ? rule.dateTo : to;
  let dates: string[] = [];
  if (rule.kind === "SPECIFIC_DATES") {
    dates = strings(rule.specificDates, isDate).filter((d) => d >= from && d <= to);
  } else if (rule.kind === "DATE_RANGE" && (!rule.dateFrom || !rule.dateTo)) {
    dates = []; // a date range needs both ends
  } else {
    const days = rule.kind === "WEEKLY" ? new Set(numbers(rule.daysOfWeek)) : null;
    for (let d = start; d <= end; d = addDays(d, 1)) if (!days || days.has(weekday(d))) dates.push(d);
  }
  return dates.flatMap((date) => times.map((time) => ({ date, time, startsAt: cairoToUtc(date, time) })));
}

export type DepartureLike = {
  startsAt: Date;
  status: string;
  capacity: number;
  seatsReserved: number;
  seatsHeld: number;
};

export function seatsLeft(d: DepartureLike): number {
  return Math.max(0, d.capacity - d.seatsReserved - d.seatsHeld);
}

/** Last moment a departure can be booked: its start minus the product's cut-off. */
export function salesCloseAt(startsAt: Date, cutoffHours: number): Date {
  return new Date(startsAt.getTime() - cutoffHours * 3600_000);
}

/**
 * Whether a departure can be booked now for `seats` travellers: open, before the cut-off, not on a
 * blackout date (Cairo calendar) and with enough places left.
 */
export function isBookable(
  d: DepartureLike,
  opts: { cutoffHours: number; blackouts: ReadonlySet<string>; now: Date; seats?: number },
): boolean {
  return (
    d.status === "OPEN" &&
    salesCloseAt(d.startsAt, opts.cutoffHours) > opts.now &&
    !opts.blackouts.has(cairoDate(d.startsAt)) &&
    seatsLeft(d) >= (opts.seats ?? 1)
  );
}

/** Earliest Cairo date a request without a fixed departure may ask for. */
export function earliestRequestDate(cutoffHours: number, now: Date): string {
  return cairoDate(new Date(now.getTime() + cutoffHours * 3600_000));
}

export function departureLabel(startsAt: Date) {
  return { date: cairoDate(startsAt), time: cairoTime(startsAt) };
}
