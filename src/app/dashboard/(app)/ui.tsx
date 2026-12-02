import { ArrowUpRight, type LucideIcon } from "lucide-react";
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
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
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
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const qs = new URLSearchParams(
          Object.entries({ ...keep, [param]: o.value }).filter((e): e is [string, string] => !!e[1]),
        ).toString();
        return (
          <Link
            key={o.value ?? "all"}
            href={qs ? `${base}?${qs}` : base}
            aria-current={current === o.value ? "page" : undefined}
            className="rounded-full border border-grey-200 bg-white px-3.5 py-1.5 text-[0.82rem] text-grey-700 shadow-card hover:border-admin-royal/40 hover:bg-admin-soft hover:text-admin-900 aria-[current=page]:border-admin-royal aria-[current=page]:bg-admin-royal aria-[current=page]:text-white aria-[current=page]:shadow-none"
          >
            {o.label}
            {o.count ? (
              <span className="ms-1.5 rounded-full bg-current/10 px-1.5 text-[0.72rem] font-semibold tabular-nums">
                {o.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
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
  blue: "bg-admin-soft text-admin-royal",
  teal: "bg-admin-mint text-admin-teal-ink",
  violet: "bg-admin-lavender text-admin-violet",
  ivory: "bg-admin-ivory text-admin-900",
} as const;
export type Tone = keyof typeof TONES;

/** Metric tile with a tinted icon chip; the whole tile is the link when `href` is given. */
export function StatTile({
  label,
  value,
  hint,
  href,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  href?: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  return (
    <div
      className={`${card} relative p-4 ${href ? "transition focus-within:ring-2 focus-within:ring-admin-royal hover:-translate-y-0.5 hover:border-admin-royal/40 hover:shadow-lift" : ""}`}
    >
      <dt className="flex items-center gap-3 text-[0.82rem] text-grey-500">
        <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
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
      <dd className="mt-3">
        <span className="block text-2xl font-semibold text-admin-900 tabular-nums">{value}</span>
        {hint && <span className="mt-0.5 block text-xs text-grey-500">{hint}</span>}
      </dd>
    </div>
  );
}
