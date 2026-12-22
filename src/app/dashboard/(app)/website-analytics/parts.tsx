import Link from "next/link";
import type { ReactNode } from "react";
import { isLocale, localeInfo, locales } from "@/i18n/config";
import { PAGE_TYPES } from "@/server/modules/analytics/pages";
import { DEVICES, type ContentRow, type Filters, filterParams, RANGES, type Share } from "@/server/modules/analytics/reports";
import { SOURCES } from "@/server/modules/analytics/visitor";
import { card, inlineLink } from "../ui";
import type { FilterField } from "./AnalyticsFilters";

export const BASE = "/dashboard/website-analytics";
export const num = (v: number) => v.toLocaleString("en-US");

export function duration(seconds: number | null) {
  if (seconds === null) return "—";
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

export function address(base: string, params: Record<string, string | undefined>) {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString();
  return q ? `${base}?${q}` : base;
}

const options = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

export function filterFields(f: Filters, pages: { value: string; label: string }[]): FilterField[] {
  if (f.page && !pages.some((p) => p.value === f.page)) pages = [{ value: f.page, label: "Selected page" }, ...pages];
  return [
    { name: "range", label: "Period", options: options(RANGES), value: f.range },
    { name: "type", label: "Content type", any: "All types", options: options(PAGE_TYPES), value: f.type },
    { name: "page", label: "Page", any: "All pages", options: pages, value: f.page },
    {
      name: "locale",
      label: "Language",
      any: "All languages",
      options: locales.map((l) => ({ value: l, label: localeInfo[l].englishName })),
      value: f.locale,
    },
    { name: "device", label: "Device", any: "All devices", options: options(DEVICES), value: f.device },
    { name: "source", label: "Traffic source", any: "All sources", options: options(SOURCES), value: f.source },
  ];
}

export function Panel({ title, note, link, children }: { title: string; note?: string; link?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className={`${card} flex min-w-0 flex-col p-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-admin-900">{title}</h2>
        {link}
      </div>
      {note && <p className="mt-0.5 text-xs text-grey-500">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

const Empty = () => <p className="text-sm text-grey-500">No views in this period.</p>;

type Bar = { key: string; label: string; value: number; detail?: string; href?: string; tag?: string };

/** Ranked bars in one colour: the length carries the size, the number is written beside it. */
export function Bars({ rows, unit, share }: { rows: Bar[]; unit: string; share?: boolean }) {
  if (rows.length === 0) return <Empty />;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <ol className="flex flex-col gap-2.5 text-sm">
      {rows.map((r) => {
        const pct = share && total ? ` · ${Math.round((r.value / total) * 100)}%` : "";
        return (
          <li key={r.key} title={`${r.label}: ${num(r.value)} ${unit}${r.detail ? `, ${r.detail}` : ""}`}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-admin-900">
                {r.href ? (
                  <Link href={r.href} className="hover:underline">
                    {r.label}
                  </Link>
                ) : (
                  r.label
                )}
                {r.tag && <span className="ms-2 text-xs text-grey-500">{r.tag}</span>}
              </span>
              <span className="shrink-0 font-medium text-admin-900 tabular-nums">
                {num(r.value)}
                <span className="font-normal text-grey-500">{pct}</span>
              </span>
            </span>
            <span aria-hidden className="mt-1 block h-1.5 rounded-sm bg-grey-100">
              {r.value > 0 && (
                <span
                  className="block h-full min-w-0.5 rounded-e-sm bg-[#008f86]"
                  style={{ width: `${(r.value / max) * 100}%` }}
                />
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export const shareBars = (rows: Share[]): Bar[] =>
  rows.map((r) => ({ key: r.key, label: r.label, value: r.sessions, detail: `${num(r.views)} page views` }));

/** Top list whose names filter the page to that item. */
export function TopContent({ rows, filters }: { rows: ContentRow[]; filters: Filters }) {
  return (
    <Bars
      unit="page views"
      rows={rows
        .filter((r) => r.views > 0)
        .slice(0, 10)
        .map((r) => ({
          key: r.pageKey,
          label: r.title,
          value: r.views,
          detail: `${num(r.visitors)} unique visitors`,
          href: address(BASE, { ...filterParams(filters), page: r.pageKey }),
        }))}
    />
  );
}

export const reportLink = (f: Filters, extra: Record<string, string | undefined>, label = "See all") => (
  <Link href={address(`${BASE}/content`, { ...filterParams(f), ...extra })} className={`${inlineLink} shrink-0 text-sm`}>
    {label}
  </Link>
);

export function Languages({ rows }: { rows: ContentRow["languages"] }) {
  if (rows.length === 0) return <span className="text-grey-500">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {rows.map((l) => (
        <span
          key={l.locale}
          title={isLocale(l.locale) ? localeInfo[l.locale].englishName : l.locale}
          className="rounded-md bg-admin-soft px-1.5 py-0.5 text-xs text-admin-900 uppercase tabular-nums"
        >
          {l.locale} {num(l.views)}
        </span>
      ))}
    </span>
  );
}
