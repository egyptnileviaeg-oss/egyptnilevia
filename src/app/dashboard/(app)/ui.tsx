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
        <h1 className="text-[1.4rem] leading-tight font-semibold text-admin-900">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-[0.875rem] text-grey-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const primaryLink =
  "inline-flex h-9 items-center gap-1.5 rounded-md bg-admin-900 px-3.5 text-[0.84rem] font-medium text-white hover:bg-admin-800";
export const secondaryLink =
  "inline-flex h-9 items-center gap-1.5 rounded-md border border-grey-300 bg-white px-3.5 text-[0.84rem] font-medium text-admin-900 hover:bg-grey-50";
export const tableWrap =
  "relative overflow-x-auto rounded-lg border border-grey-200 bg-white [&_thead]:bg-grey-50 [&_thead]:text-xs [&_thead]:text-grey-500 [&_tbody_tr]:border-t [&_tbody_tr]:border-grey-200 [&_tbody_tr:hover]:bg-admin-canvas";
export const th = "px-4 py-2.5 text-start font-medium whitespace-nowrap";
export const td = "px-4 py-3 align-middle";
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
            className="rounded-md border border-grey-200 bg-white px-3 py-1.5 text-[0.82rem] text-grey-700 hover:border-grey-300 aria-[current=page]:border-admin-900 aria-[current=page]:bg-admin-900 aria-[current=page]:text-white"
          >
            {o.label}
            {o.count ? <span className="ms-1.5 tabular-nums">{o.count}</span> : null}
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
