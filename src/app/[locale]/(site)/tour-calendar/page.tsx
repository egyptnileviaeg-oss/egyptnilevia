import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Clock, Users } from "lucide-react";
import { productHref } from "@/components/public/Cards";
import { intlLocale, money } from "@/components/public/format";
import { MediaFrame } from "@/components/public/Media";
import { PageHeader } from "@/components/public/PageHeader";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { cn } from "@/lib/cn";
import { pageMeta } from "@/lib/seo";
import { getTourCalendar, getPageHero } from "@/server/modules/public";

type Props = PageProps<"/[locale]/tour-calendar">;

/** Reads the page's banner photo before rendering, like the other content pages. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return pageMeta({ locale, siteName: t.meta.siteName, ...t.seo.calendar, path: "/tour-calendar" });
}

/**
 * Tour Calendar (D-064): a month of real open departures from the availability system, rendered on the
 * server with plain links (no client script). Experiences sold on request have no dates and are not shown.
 */
export default async function TourCalendarPage({ searchParams }: Props) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        hero
        image={await getPageHero("tourCalendar")}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.lux.calendar.title }]}
        title={t.lux.calendar.title}
        intro={t.lux.calendar.intro}
      />
      <Suspense fallback={<CalendarSkeleton />}>
        {searchParams.then((sp) => (
          <Calendar locale={locale} t={t} month={one(sp.month)} type={one(sp.type)} day={one(sp.day)} />
        ))}
      </Suspense>
    </>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function cairoToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
}
function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function Calendar({ locale, t, month: rawMonth, type, day }: { locale: Locale; t: Messages; month: string; type: string; day: string }) {
  const today = cairoToday();
  const thisMonth = today.slice(0, 7);
  const maxMonth = shiftMonth(thisMonth, 18);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) && rawMonth >= thisMonth && rawMonth <= maxMonth ? rawMonth : thisMonth;
  const kind = type === "tours" ? "TOUR" : type === "excursions" ? "EXCURSION" : null;
  const { departures: all, products } = await getTourCalendar(locale, month);
  const byId = new Map(products.map((p) => [p.id, p]));
  const departures = all.filter((d) => !kind || byId.get(d.productId)?.type === kind);
  const perDay = new Map<string, typeof departures>();
  for (const d of departures) perDay.set(d.date, [...(perDay.get(d.date) ?? []), d]);
  const firstWithDates = [...perDay.keys()].sort()[0];
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(day) && perDay.has(day) ? day : (firstWithDates ?? null);

  const base = `/${locale}/tour-calendar`;
  const href = (p: { month?: string; type?: string; day?: string }) => {
    const q = new URLSearchParams();
    const m = p.month ?? month;
    if (m !== thisMonth) q.set("month", m);
    const ty = p.type ?? type;
    if (ty === "tours" || ty === "excursions") q.set("type", ty);
    if (p.day) q.set("day", p.day);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };

  const [y, m] = month.split("-").map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lang = intlLocale(locale);
  // Weeks start on Monday (ISO); Arabic readers get the same grid mirrored by dir="rtl".
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))),
  );
  const title = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  const dayLabel = (iso: string) =>
    new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
  const prev = month > thisMonth ? shiftMonth(month, -1) : null;
  const next = month < maxMonth ? shiftMonth(month, 1) : null;
  const list = selected ? (perDay.get(selected) ?? []) : [];

  return (
    <div className="container-page grid gap-10 py-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:py-16">
      <section aria-labelledby="cal-title" className="rounded-3xl border border-grey-200 bg-white p-5 shadow-[0_20px_50px_-35px_rgba(7,27,48,0.4)] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="cal-title" className="font-display text-3xl text-navy-900 capitalize" aria-live="polite">
            {title}
          </h2>
          <div className="flex items-center gap-2">
            <MonthLink href={prev ? href({ month: prev }) : null} label={t.lux.calendar.prev}>
              <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
            </MonthLink>
            <MonthLink href={next ? href({ month: next }) : null} label={t.lux.calendar.next}>
              <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
            </MonthLink>
          </div>
        </div>
        <nav aria-label={t.lux.calendar.filter} className="mt-5 flex flex-wrap gap-2">
          {[
            ["", t.lux.calendar.allTypes],
            ["tours", t.nav.tours],
            ["excursions", t.nav.excursions],
          ].map(([v, label]) => {
            const on = (kind === null && v === "") || type === v;
            return (
              <Link
                key={v}
                href={href({ type: v })}
                rel="nofollow"
                aria-current={on ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-full border px-4 text-sm transition-colors",
                  on ? "border-navy-900 bg-navy-900 text-white" : "border-grey-300 text-navy-900 hover:border-navy-900",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <table className="mt-6 w-full table-fixed border-separate border-spacing-1.5 text-center">
          <thead>
            <tr>
              {weekdays.map((w) => (
                <th key={w} scope="col" className="pb-2 text-[0.7rem] font-medium tracking-wide text-grey-500 uppercase">
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: Math.ceil((lead + days) / 7) }, (_, w) => (
              <tr key={w}>
                {Array.from({ length: 7 }, (_, d) => {
                  const n = w * 7 + d - lead + 1;
                  if (n < 1 || n > days) return <td key={d} />;
                  const iso = `${month}-${String(n).padStart(2, "0")}`;
                  const count = perDay.get(iso)?.length ?? 0;
                  const isSel = iso === selected;
                  return (
                    <td key={d} className="p-0">
                      {count > 0 ? (
                        <Link
                          href={href({ day: iso })}
                          rel="nofollow"
                          aria-current={isSel ? "date" : undefined}
                          aria-label={`${dayLabel(iso)}: ${count === 1 ? t.lux.calendar.departureOne : interpolate(t.lux.calendar.departures, { count })}`}
                          className={cn(
                            "flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
                            isSel ? "bg-navy-900 text-white" : "bg-teal-600/10 text-navy-900 hover:bg-teal-600/20",
                          )}
                        >
                          {n}
                          <span className={cn("mt-1 size-1.5 rounded-full", isSel ? "bg-gold-400" : "bg-teal-600")} />
                        </Link>
                      ) : (
                        <span className={cn("flex aspect-square items-center justify-center rounded-xl text-sm", iso < today ? "text-grey-300" : "text-grey-500")}>
                          {n}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="day-title" className="lg:pt-2">
        {perDay.size === 0 ? (
          <div className="rounded-3xl bg-grey-50 p-8">
            <p className="text-grey-700">{t.lux.calendar.none}</p>
            <Link href={`/${locale}/contact`} className="mt-6 inline-flex h-11 items-center rounded-full bg-navy-900 px-6 text-sm font-medium text-white hover:bg-navy-800">
              {t.lux.calendar.ask}
            </Link>
          </div>
        ) : (
          <>
            <h2 id="day-title" className="font-display text-3xl text-navy-900">
              {selected ? interpolate(t.lux.calendar.on, { date: dayLabel(selected) }) : t.lux.calendar.chooseDay}
            </h2>
            <ul className="mt-6 flex flex-col gap-4">
              {list.map((d) => {
                const p = byId.get(d.productId)!;
                return (
                  <li key={`${d.productId}-${d.time}`}>
                    <article className="group relative flex gap-4 rounded-2xl border border-grey-200 bg-white p-3 transition-shadow hover:shadow-[0_16px_40px_-24px_rgba(7,27,48,0.45)]">
                      <MediaFrame image={p.image} sizes="120px" className="aspect-square w-24 shrink-0 rounded-xl sm:w-28" />
                      <div className="flex min-w-0 flex-1 flex-col py-1">
                        <h3 className="font-display text-xl leading-snug text-navy-900">
                          <Link href={productHref(locale, p)} className="outline-none after:absolute after:inset-0 focus-visible:underline">
                            {p.title}
                          </Link>
                        </h3>
                        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-grey-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock aria-hidden className="size-4" />
                            <bdi>{d.time}</bdi>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Users aria-hidden className="size-4" />
                            {interpolate(t.lux.calendar.seatsLeft, { count: d.seatsLeft })}
                          </span>
                        </p>
                        <p className="mt-auto flex items-center justify-between gap-3 pt-2 text-sm">
                          <span className="font-medium text-navy-900">
                            {p.fromPrice ? (
                              <>
                                {t.site.from} <bdi>{money(p.fromPrice, p.currency, locale)}</bdi>
                              </>
                            ) : (
                              t.site.priceOnRequest
                            )}
                          </span>
                          <span className="text-teal-600 group-hover:underline">{t.lux.calendar.book} →</span>
                        </p>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function MonthLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  const cls = "flex size-10 items-center justify-center rounded-full border border-grey-200 text-navy-900";
  return href ? (
    <Link href={href} rel="nofollow" aria-label={label} className={`${cls} hover:border-navy-900`}>
      {children}
    </Link>
  ) : (
    <span aria-hidden className={`${cls} opacity-30`}>
      {children}
    </span>
  );
}

function CalendarSkeleton() {
  return (
    <div className="container-page grid gap-10 py-12 lg:grid-cols-2" aria-hidden>
      <Skeleton className="aspect-square w-full rounded-3xl" />
      <Skeleton className="h-64 w-full rounded-3xl" />
    </div>
  );
}
