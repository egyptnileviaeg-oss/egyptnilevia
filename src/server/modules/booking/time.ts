/**
 * Africa/Cairo calendar helpers. Departure times are entered and shown in Cairo time and stored in UTC;
 * Egypt observes daylight saving time, so offsets are read from the time zone database, never hardcoded.
 */
export const CAIRO = "Africa/Cairo";

const partsFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAIRO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function cairoParts(at: Date) {
  const p = Object.fromEntries(partsFormat.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Calendar date in Cairo, "YYYY-MM-DD". */
export function cairoDate(at: Date): string {
  return cairoParts(at).date;
}

/** Clock time in Cairo, "HH:mm". */
export function cairoTime(at: Date): string {
  return cairoParts(at).time;
}

function offsetMinutes(at: Date): number {
  const { date, time } = cairoParts(at);
  const asUtc = Date.UTC(
    +date.slice(0, 4),
    +date.slice(5, 7) - 1,
    +date.slice(8, 10),
    +time.slice(0, 2),
    +time.slice(3, 5),
  );
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** The UTC instant of a Cairo wall-clock time. */
export function cairoToUtc(date: string, time: string): Date {
  const wall = Date.UTC(
    +date.slice(0, 4),
    +date.slice(5, 7) - 1,
    +date.slice(8, 10),
    +time.slice(0, 2),
    +time.slice(3, 5),
  );
  let guess = new Date(wall - offsetMinutes(new Date(wall)) * 60000);
  // A second pass settles instants next to a daylight-saving change.
  guess = new Date(wall - offsetMinutes(guess) * 60000);
  return guess;
}

/** Adds whole days to a "YYYY-MM-DD" date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a "YYYY-MM-DD" date. */
export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** A `@db.Date` value as "YYYY-MM-DD" (stored at UTC midnight). */
export function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
