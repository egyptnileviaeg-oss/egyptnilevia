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
      <div>
        <h1 className="text-2xl font-semibold text-navy-900">{title}</h1>
        {description && <p className="mt-1 text-grey-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export const primaryLink =
  "inline-flex h-10 items-center rounded-[4px] bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-700";
export const secondaryLink =
  "inline-flex h-10 items-center rounded-[4px] border border-navy-900 px-4 text-sm font-medium text-navy-900 hover:bg-grey-50";
export const tableWrap = "overflow-x-auto rounded-[6px] border border-grey-200 bg-white";
export const th = "px-4 py-3 text-start font-medium";
export const td = "px-4 py-2.5";
export const inlineLink = "text-blue-600 underline underline-offset-2 hover:text-navy-900";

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
            className="rounded-full border border-grey-200 px-3 py-1.5 text-sm aria-[current=page]:border-navy-900 aria-[current=page]:bg-navy-900 aria-[current=page]:text-white"
          >
            {o.label}
            {o.count ? <span className="ms-1.5 tabular-nums opacity-70">{o.count}</span> : null}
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
    <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
      {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages && <Link href={href(page + 1)}>Next</Link>}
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
        <span className="font-medium text-navy-900">{label}</span>
        <input
          type="search"
          name={name}
          defaultValue={value}
          maxLength={100}
          className="h-10 w-64 rounded-[4px] border border-grey-300 px-3"
        />
      </label>
      <button type="submit" className="h-10 rounded-[4px] border border-navy-900 px-4 text-sm text-navy-900">
        Search
      </button>
    </form>
  );
}

export function str(v: string | string[] | undefined): string | undefined {
  return typeof v === "string" && v ? v : undefined;
}
