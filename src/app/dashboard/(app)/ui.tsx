import { ArrowUpRight, Check, ChevronDown, type LucideIcon, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Small server-rendered building blocks shared by dashboard pages. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="relative isolate flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-white bg-[linear-gradient(115deg,#ffffff_0%,#f5f9ff_55%,#edf8f5_100%)] px-5 py-5 shadow-card sm:px-6">
      <span
        aria-hidden
        className="absolute -end-16 -top-20 -z-10 size-56 rounded-full bg-[radial-gradient(circle,rgb(91_70_176/0.12),transparent_70%)]"
      />
      <span
        aria-hidden
        className="absolute end-40 -bottom-24 -z-10 size-56 rounded-full bg-[radial-gradient(circle,rgb(21_158_154/0.12),transparent_70%)]"
      />
      <div className="min-w-0">
        <span
          aria-hidden
          className="mb-2.5 block h-1 w-10 rounded-full bg-gradient-to-r from-admin-royal via-admin-teal to-[#7b5fd6]"
        />
        <h1 className="text-[1.6rem] leading-tight font-semibold tracking-[-0.01em] text-admin-900">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-3xl text-[0.9rem] leading-relaxed text-[#5a6b80]">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const primaryLink =
  "inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-b from-admin-royal to-admin-900 px-4 text-[0.84rem] font-medium text-white shadow-[0_1px_2px_rgb(6_27_53/0.2),inset_0_1px_0_rgb(255_255_255/0.12)] hover:-translate-y-px hover:shadow-lift active:translate-y-0";
export const secondaryLink =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-grey-300 bg-white px-3.5 text-[0.84rem] font-medium text-admin-900 shadow-card hover:border-admin-royal/40 hover:bg-admin-soft active:bg-admin-sky";
export const tableWrap =
  "relative overflow-x-auto rounded-xl border border-grey-200 bg-white shadow-card [&_thead]:text-grey-500 [&_tbody_tr]:border-t [&_tbody_tr]:border-grey-200/70";
export const th = "px-4 py-3 text-start font-semibold whitespace-nowrap";
export const td = "px-4 py-3.5 align-middle";
export const inlineLink = "text-blue-600 underline underline-offset-2 hover:text-admin-900";

export function FilterTabs({
  label,
  base,
  param,
  current,
  options,
  keep = {},
}: {
  label: string;
  base: string;
  param: string;
  current: string | undefined;
  options: { value: string | undefined; label: string; count?: number }[];
  keep?: Record<string, string | undefined>;
}) {
  const href = (value: string | undefined) => {
    const qs = new URLSearchParams(
      Object.entries({ ...keep, [param]: value }).filter((e): e is [string, string] => !!e[1]),
    ).toString();
    return qs ? `${base}?${qs}` : base;
  };
  const selected = options.find((o) => o.value === current) ?? options[0]!;
  const filtered = current !== undefined && current !== options[0]?.value;
  const name = label.replace(/^Filter by /, "");
  return (
    <details data-menu data-filter className="group/f relative">
      <summary
        className={`flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl border px-3.5 text-[0.84rem] shadow-card transition hover:-translate-y-px hover:shadow-lift [&::-webkit-details-marker]:hidden ${filtered ? "border-admin-royal/40 bg-gradient-to-b from-white to-admin-soft text-admin-900" : "border-grey-200 bg-white text-grey-700"}`}
      >
        <SlidersHorizontal
          aria-hidden
          className={`size-4 ${filtered ? "text-admin-royal" : "text-grey-500"}`}
        />
        <span className="text-grey-500">{name.charAt(0).toUpperCase() + name.slice(1)}:</span>
        <span className="font-semibold text-admin-900">{selected.label}</span>
        <ChevronDown
          aria-hidden
          className="size-4 text-grey-500 transition-transform group-open/f:rotate-180"
        />
      </summary>
      <nav
        aria-label={label}
        className="absolute start-0 z-40 mt-2 w-max max-w-[min(20rem,calc(100vw-2rem))] min-w-56 rounded-xl border border-grey-200 bg-white p-1.5 shadow-lift"
      >
        <ul className="flex flex-col gap-0.5">
          {options.map((o) => (
            <li key={o.value ?? "all"}>
              <Link
                href={href(o.value)}
                aria-current={current === o.value ? "page" : undefined}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[0.84rem] text-grey-700 hover:bg-admin-soft hover:text-admin-900 aria-[current=page]:bg-admin-soft aria-[current=page]:font-semibold aria-[current=page]:text-admin-royal"
              >
                <Check
                  aria-hidden
                  className={`size-4 shrink-0 ${current === o.value ? "text-admin-teal" : "invisible"}`}
                />
                <span className="flex-1">{o.label}</span>
                {o.count ? (
                  <span className="rounded-full bg-admin-sky px-2 py-0.5 text-[0.72rem] font-semibold text-admin-royal tabular-nums">
                    {o.count}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}

export function Pager({
  base,
  page,
  pages,
  params = {},
}: {
  base: string;
  page: number;
  pages: number;
  params?: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;
  const href = (p: number) =>
    `${base}?${new URLSearchParams(
      Object.entries({ ...params, page: String(p) }).filter((e): e is [string, string] => !!e[1]),
    )}`;
  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-2 text-[0.84rem]">
      <span className="me-2 text-grey-500">
        Page {page} of {pages}
      </span>
      {page > 1 && (
        <Link href={href(page - 1)} className={secondaryLink}>
          Previous
        </Link>
      )}
      {page < pages && (
        <Link href={href(page + 1)} className={secondaryLink}>
          Next
        </Link>
      )}
    </nav>
  );
}

export function SearchForm({
  action,
  name = "q",
  value,
  label,
  hidden = {},
}: {
  action: string;
  name?: string;
  value?: string;
  label: string;
  hidden?: Record<string, string | undefined>;
}) {
  return (
    <form action={action} role="search" className="flex flex-wrap items-end gap-2">
      {Object.entries(hidden).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-medium text-grey-700">{label}</span>
        <input
          type="search"
          name={name}
          defaultValue={value}
          maxLength={100}
          className="h-9 w-64 max-w-full rounded-md border border-grey-300 bg-white px-3 focus:border-admin-800 focus:outline-none"
        />
      </label>
      <button type="submit" className={secondaryLink}>
        Search
      </button>
    </form>
  );
}

export function str(v: string | string[] | undefined): string | undefined {
  return typeof v === "string" && v ? v : undefined;
}

/** Shared card surface for dashboard panels. */
export const card = "rounded-xl border border-grey-200 bg-white shadow-card";

const TONES = {
  blue: "bg-gradient-to-br from-admin-soft to-admin-sky text-admin-royal ring-1 ring-admin-royal/10",
  teal: "bg-gradient-to-br from-admin-mint to-[#cdeee4] text-admin-teal-ink ring-1 ring-admin-teal/15",
  violet: "bg-gradient-to-br from-admin-lavender to-[#e2dbff] text-admin-violet ring-1 ring-admin-violet/10",
  ivory: "bg-gradient-to-br from-admin-ivory to-[#efece3] text-admin-900 ring-1 ring-grey-300/60",
} as const;
const SPARK = { blue: "#174a83", teal: "#159e9a", violet: "#5b46b0", ivory: "#0a2647" } as const;
export type Tone = keyof typeof TONES;

/** Tiny trend line for a metric; decorative, the number beside it carries the meaning. */
export function Sparkline({
  values,
  color,
  className = "h-10 w-24",
}: {
  values: number[];
  color: string;
  className?: string;
}) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${36 - (v / max) * 32}`);
  const id = `sp${color.slice(1)}`;
  return (
    <svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className={className}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,40 ${pts.join(" ")} 100,40`} fill={`url(#${id})`} />
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke={color}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Change against the previous period, e.g. "↑ 12%". Hidden when there is nothing to compare with. */
export function Trend({ value }: { value?: number | null }) {
  if (value === null || value === undefined) return null;
  const up = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[0.72rem] font-semibold ${up ? "bg-success-50 text-success-600" : "bg-danger-50 text-danger-600"}`}
    >
      <span aria-hidden>{up ? "↑" : "↓"}</span>
      {Math.abs(value)}%<span className="sr-only"> {up ? "up" : "down"} on the previous period</span>
    </span>
  );
}

/** Metric tile with a tinted icon chip, optional trend and sparkline; the whole tile links when `href` is given. */
export function StatTile({
  label,
  value,
  hint,
  href,
  icon: Icon,
  tone = "blue",
  trend,
  spark,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  href?: string;
  icon: LucideIcon;
  tone?: Tone;
  trend?: number | null;
  spark?: number[];
}) {
  return (
    <div
      className={`${card} relative overflow-hidden p-4 ${href ? "transition focus-within:ring-2 focus-within:ring-admin-royal hover:-translate-y-0.5 hover:border-admin-royal/40 hover:shadow-lift" : ""}`}
    >
      <dt className="flex items-center gap-3 text-[0.82rem] font-medium text-grey-500">
        <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          {href ? (
            <Link href={href} className="after:absolute after:inset-0 focus:outline-none">
              {label}
            </Link>
          ) : (
            label
          )}
        </span>
        {href && (
          <ArrowUpRight aria-hidden className="size-4 shrink-0 self-start text-grey-500 rtl:-scale-x-100" />
        )}
      </dt>
      <dd className="mt-3 flex items-end justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-[1.75rem] leading-tight font-bold tracking-tight text-admin-900 tabular-nums">
            {value}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-grey-500">
            <Trend value={trend} />
            {hint}
          </span>
        </span>
        {spark && <Sparkline values={spark} color={SPARK[tone]} />}
      </dd>
    </div>
  );
}
