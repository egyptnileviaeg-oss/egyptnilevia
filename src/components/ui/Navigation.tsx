"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Tab, TabList, TabPanel, Tabs as AriaTabs, type Key } from "react-aria-components";
import { cn } from "@/lib/cn";

export function Tabs({
  label,
  tabs,
  selectedKey,
  onSelectionChange,
  className,
}: {
  label: string;
  tabs: { id: string; title: string; content: ReactNode }[];
  selectedKey?: Key;
  onSelectionChange?: (key: Key) => void;
  className?: string;
}) {
  return (
    <AriaTabs selectedKey={selectedKey} onSelectionChange={onSelectionChange} className={className}>
      <TabList aria-label={label} className="flex gap-6 overflow-x-auto border-b border-grey-200">
        {tabs.map((t) => (
          <Tab
            key={t.id}
            id={t.id}
            className="-mb-px cursor-pointer border-b-2 border-transparent pt-1 pb-3 text-sm font-medium whitespace-nowrap text-grey-500 outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:text-navy-900 data-[selected]:border-navy-900 data-[selected]:text-navy-900"
          >
            {t.title}
          </Tab>
        ))}
      </TabList>
      {tabs.map((t) => (
        <TabPanel key={t.id} id={t.id} className="pt-5 outline-none">
          {t.content}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}

export function Breadcrumbs({ label, items }: { label: string; items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-grey-500">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1.5">
              {item.href && !last ? (
                <Link href={item.href} className="hover:text-navy-900 hover:underline">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={cn(last && "text-charcoal-900")}>
                  {item.label}
                </span>
              )}
              {!last && <ChevronRight aria-hidden className="size-3.5 rtl:rotate-180" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Link-based pagination so every page is a crawlable URL. */
export function Pagination({
  page,
  total,
  hrefFor,
  labels,
}: {
  page: number;
  total: number;
  hrefFor: (page: number) => string;
  labels: { nav: string; previous: string; next: string; page: (n: number) => string };
}) {
  if (total <= 1) return null;
  const pages = pageWindow(page, total);
  const cell = "flex h-10 min-w-10 items-center justify-center rounded-[4px] px-3 text-sm tabular-nums";
  return (
    <nav aria-label={labels.nav} className="flex items-center justify-center gap-1">
      {page > 1 ? (
        <Link
          href={hrefFor(page - 1)}
          rel="prev"
          className={cn(cell, "hover:bg-grey-100")}
          aria-label={labels.previous}
        >
          <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      ) : (
        <span className={cn(cell, "text-grey-300")} aria-hidden>
          <ChevronLeft className="size-4 rtl:rotate-180" />
        </span>
      )}
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} className={cn(cell, "text-grey-500")} aria-hidden>
            …
          </span>
        ) : p === page ? (
          <span key={p} aria-current="page" className={cn(cell, "bg-navy-900 text-white")}>
            {p}
          </span>
        ) : (
          <Link
            key={p}
            href={hrefFor(p)}
            aria-label={labels.page(p)}
            className={cn(cell, "hover:bg-grey-100")}
          >
            {p}
          </Link>
        ),
      )}
      {page < total ? (
        <Link
          href={hrefFor(page + 1)}
          rel="next"
          className={cn(cell, "hover:bg-grey-100")}
          aria-label={labels.next}
        >
          <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      ) : (
        <span className={cn(cell, "text-grey-300")} aria-hidden>
          <ChevronRight className="size-4 rtl:rotate-180" />
        </span>
      )}
    </nav>
  );
}

/** Page numbers to show: first, last, current ±1, with ellipses for gaps. */
export function pageWindow(page: number, total: number): (number | "…")[] {
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Progress indicator for multi-step flows (booking, tailor-made enquiry). */
export function Stepper({ steps, current, label }: { steps: string[]; current: number; label: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {steps.map((s, i) => {
          const state = i < current ? "done" : i === current ? "current" : "todo";
          return (
            <li
              key={s}
              className="flex items-center gap-2 text-sm"
              aria-current={state === "current" ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full border text-xs tabular-nums",
                  state === "done" && "border-navy-900 bg-navy-900 text-white",
                  state === "current" && "border-navy-900 text-navy-900",
                  state === "todo" && "border-grey-300 text-grey-500",
                )}
              >
                {i + 1}
              </span>
              <span className={cn(state === "todo" ? "text-grey-500" : "font-medium text-navy-900")}>
                {s}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
