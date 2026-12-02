import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  CalendarDays,
  FileText,
  ImageUp,
  type LucideIcon,
  Map as MapIcon,
  Pencil,
  Settings,
  Ship,
  ShieldCheck,
  Star,
  UserPlus,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusPill } from "@/components/ui/States";
import banner from "./nile-banner.webp";
import { card } from "./ui";

/** Wide welcome banner: navy panel fading into a Nile photograph (decorative). */
export function OverviewHero({
  name,
  children,
  actions,
}: {
  name: string;
  children: ReactNode;
  actions: { label: string; href: string }[];
}) {
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-admin-900 text-white shadow-lift">
      <Image
        src={banner}
        alt=""
        priority
        placeholder="blur"
        sizes="(min-width: 1024px) 70vw, 100vw"
        className="absolute inset-0 -z-10 h-full w-full object-cover md:start-auto md:w-[76%] rtl:-scale-x-100"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#061b35_0%,#061b35_26%,#061b35d9_40%,#0a264759_68%,#0a264700_100%)] max-md:bg-[linear-gradient(180deg,#061b35cc,#061b35f2)] rtl:-scale-x-100"
      />
      <div className="flex min-h-[220px] max-w-xl flex-col justify-center gap-3 px-6 py-8 sm:px-8">
        <p className="text-xs font-semibold tracking-[0.18em] text-[#9fd0ff] uppercase">
          Egypt Nilevia dashboard
        </p>
        <h1 className="font-display text-[1.9rem] leading-tight font-semibold sm:text-[2.3rem]">
          Welcome, {name}
        </h1>
        <div className="text-[0.95rem] text-white/85">{children}</div>
        {actions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2.5">
            {actions.map((a, i) => (
              <Link
                key={a.href}
                href={a.href}
                className={
                  i === 0
                    ? "inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-admin-900 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
                    : "inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium text-white ring-1 ring-white/60 transition hover:bg-white/10"
                }
              >
                {a.label}
                {i === 0 && <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Heading row for an Overview panel with an optional "View all" link. */
export function PanelHead({
  id,
  title,
  href,
  linkLabel = "View all",
}: {
  id: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="text-[1.05rem] font-semibold text-admin-900">
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-[0.82rem] font-medium text-admin-royal hover:underline"
        >
          {linkLabel}
          <ArrowRight aria-hidden className="size-3.5 rtl:rotate-180" />
        </Link>
      )}
    </div>
  );
}

type Point = { day: string; bookings: number; travellers: number; cancelled: number };
const SERIES = [
  { key: "bookings", label: "Bookings", color: "#174a83" },
  { key: "travellers", label: "Travellers", color: "#159e9a" },
  { key: "cancelled", label: "Cancelled", color: "#7b5fd6" },
] as const;

/** Daily bookings, travellers and cancellations for the chosen period. */
export function TrendChart({ points }: { points: Point[] }) {
  const max = Math.max(1, ...points.flatMap((p) => [p.bookings, p.travellers, p.cancelled]));
  const x = (i: number) => (points.length < 2 ? 50 : (i / (points.length - 1)) * 100);
  const y = (v: number) => 95 - (v / max) * 85;
  const line = (k: (typeof SERIES)[number]["key"]) => points.map((p, i) => `${x(i)},${y(p[k])}`).join(" ");
  const total = (k: (typeof SERIES)[number]["key"]) => points.reduce((s, p) => s + p[k], 0);
  const ticks = [0, Math.floor((points.length - 1) / 2), points.length - 1].filter(
    (v, i, a) => a.indexOf(v) === i,
  );
  const short = (d: string) =>
    new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
      new Date(`${d}T00:00:00Z`),
    );
  return (
    <figure className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-grey-700">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: s.color }} />
            {s.label} <span className="font-semibold text-admin-900 tabular-nums">{total(s.key)}</span>
          </li>
        ))}
      </ul>
      <div className="relative h-48">
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="border-t border-grey-200/70" />
          ))}
        </div>
        <svg
          role="img"
          aria-label={`Daily figures from ${points[0]?.day} to ${points.at(-1)?.day}: ${SERIES.map((s) => `${total(s.key)} ${s.label.toLowerCase()}`).join(", ")}.`}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#174a83" stopOpacity="0.25" />
              <stop offset="1" stopColor="#174a83" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,100 ${line("bookings")} 100,100`} fill="url(#trend-fill)" />
          {SERIES.map((s) => (
            <polyline
              key={s.key}
              points={line(s.key)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.key === "bookings" ? 2.5 : 2}
              strokeDasharray={s.key === "cancelled" ? "4 3" : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>
      <div aria-hidden className="flex justify-between text-[0.72rem] text-grey-500 tabular-nums">
        {ticks.map((t) => (
          <span key={t}>{short(points[t]!.day)}</span>
        ))}
      </div>
    </figure>
  );
}

const STATUS_TONE = { OPEN: "success", CLOSED: "warning", BLOCKED: "danger", CANCELLED: "danger" } as const;
const STATUS_LABEL = { OPEN: "Open", CLOSED: "Closed", BLOCKED: "Blocked", CANCELLED: "Cancelled" } as const;

/** The next booked departures with cover photo, date chip, guests and status. */
export function DepartureList({
  rows,
}: {
  rows: {
    id: string;
    date: string;
    time: string;
    title: string;
    image: string | null;
    guests: number;
    capacity: number;
    status: keyof typeof STATUS_TONE;
  }[];
}) {
  if (rows.length === 0)
    return (
      <p className="flex items-center gap-3 rounded-xl bg-admin-soft/60 p-4 text-sm text-grey-700">
        <Ship aria-hidden className="size-5 text-admin-royal" />
        No booked departures in the next 30 days.
      </p>
    );
  const parts = (d: string) => {
    const at = new Date(`${d}T00:00:00Z`);
    const f = (o: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(at);
    return { day: f({ day: "numeric" }), month: f({ month: "short" }), weekday: f({ weekday: "short" }) };
  };
  return (
    <ul className="flex flex-col divide-y divide-grey-200/70">
      {rows.map((d) => {
        const p = parts(d.date);
        return (
          <li key={d.id} className="group relative flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            {d.image ? (
              // Stored media is served as-is from /media (D-045).
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.image} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover shadow-card" />
            ) : (
              <span
                aria-hidden
                className="grid h-14 w-20 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-admin-royal to-admin-teal text-white shadow-card"
              >
                <Ship className="size-6" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <Link
                href={`/dashboard/bookings?departure=${d.id}`}
                className="block truncate font-semibold text-admin-900 group-hover:text-admin-royal after:absolute after:inset-0"
              >
                {d.title}
              </Link>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-grey-500">
                <span className="inline-flex items-center gap-1">
                  <Users aria-hidden className="size-3.5" />
                  {d.guests} of {d.capacity} seats
                </span>
                <span className="tabular-nums">
                  {p.weekday} {d.time}
                </span>
              </p>
            </div>
            <span className="hidden flex-col items-center rounded-lg bg-admin-soft px-2.5 py-1 text-admin-royal sm:flex">
              <span className="text-[0.65rem] font-semibold uppercase">{p.month}</span>
              <span className="text-lg leading-none font-bold tabular-nums">{p.day}</span>
            </span>
            <StatusPill tone={STATUS_TONE[d.status]}>{STATUS_LABEL[d.status]}</StatusPill>
          </li>
        );
      })}
    </ul>
  );
}

const ACTION_ICON: Record<string, { icon: LucideIcon; tint: string }> = {
  booking: { icon: CalendarPlus, tint: "from-admin-soft to-admin-sky text-admin-royal" },
  tour: { icon: MapIcon, tint: "from-admin-mint to-[#cdeee4] text-admin-teal-ink" },
  media: { icon: ImageUp, tint: "from-admin-lavender to-[#e2dbff] text-admin-violet" },
  staff: { icon: UserPlus, tint: "from-admin-ivory to-[#efece3] text-admin-900" },
  blog: { icon: Pencil, tint: "from-admin-soft to-admin-sky text-admin-royal" },
  reports: { icon: CalendarDays, tint: "from-admin-mint to-[#cdeee4] text-admin-teal-ink" },
};

/** Large shortcut tiles. */
export function QuickTiles({ items }: { items: { label: string; href: string; icon: string }[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
      {items.map((a) => {
        const v = ACTION_ICON[a.icon] ?? ACTION_ICON.booking!;
        return (
          <li key={a.href}>
            <Link
              href={a.href}
              className="flex h-full flex-col items-center gap-2.5 rounded-xl border border-grey-200 bg-white px-3 py-4 text-center text-[0.84rem] font-medium text-admin-900 transition hover:-translate-y-0.5 hover:border-admin-royal/30 hover:shadow-lift"
            >
              <span
                aria-hidden
                className={`grid size-11 place-items-center rounded-xl bg-gradient-to-br ${v.tint}`}
              >
                <v.icon className="size-5" />
              </span>
              {a.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const ENTITY: Record<string, { icon: LucideIcon; tint: string }> = {
  booking: { icon: CalendarDays, tint: "bg-admin-soft text-admin-royal" },
  product: { icon: MapIcon, tint: "bg-admin-mint text-admin-teal-ink" },
  review: { icon: Star, tint: "bg-warning-50 text-warning-600" },
  media: { icon: ImageUp, tint: "bg-admin-lavender text-admin-violet" },
  article: { icon: FileText, tint: "bg-admin-soft text-admin-royal" },
  page: { icon: BookOpen, tint: "bg-admin-soft text-admin-royal" },
  staff: { icon: ShieldCheck, tint: "bg-admin-lavender text-admin-violet" },
  user: { icon: ShieldCheck, tint: "bg-admin-lavender text-admin-violet" },
  setting: { icon: Settings, tint: "bg-admin-ivory text-admin-900" },
};
const when = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Cairo",
});
const human = (s: string) => {
  const t = s.replaceAll(/[._]/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Latest audited staff actions as a small timeline. */
export function ActivityList({
  rows,
}: {
  rows: { id: string; at: Date; action: string; entityType: string; who: string }[];
}) {
  if (rows.length === 0) return <p className="text-sm text-grey-500">No staff activity recorded yet.</p>;
  return (
    <ol className="relative flex flex-col gap-3.5 before:absolute before:inset-y-2 before:start-[15px] before:w-px before:bg-grey-200">
      {rows.map((r) => {
        const key = Object.keys(ENTITY).find((k) => r.entityType.toLowerCase().includes(k));
        const v = ENTITY[key ?? "setting"]!;
        return (
          <li key={r.id} className="relative flex items-start gap-3">
            <span
              aria-hidden
              className={`grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-white ${v.tint}`}
            >
              <v.icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1 text-[0.84rem]">
              <p className="font-medium text-admin-900">{human(r.action)}</p>
              <p className="text-xs text-grey-500">
                {r.who} · <time dateTime={r.at.toISOString()}>{when.format(r.at)}</time>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export const panel = `${card} p-5`;
