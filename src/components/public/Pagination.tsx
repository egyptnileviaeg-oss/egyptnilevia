import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

function windowOf(page: number, total: number): (number | "…")[] {
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Server-rendered, link-based pagination: every page is a crawlable URL. */
export function LinkPagination({
  page,
  total,
  href,
  labels,
}: {
  page: number;
  total: number;
  href: (page: number) => string;
  labels: { nav: string; previous: string; next: string; page: (n: number) => string };
}) {
  if (total <= 1) return null;
  const cell = "flex h-10 min-w-10 items-center justify-center rounded-[4px] px-3 text-sm tabular-nums";
  return (
    <nav aria-label={labels.nav} className="mt-12 flex items-center justify-center gap-1">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" aria-label={labels.previous} className={cn(cell, "hover:bg-grey-100")}>
          <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      )}
      {windowOf(page, total).map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} aria-hidden className={cn(cell, "text-grey-500")}>
            …
          </span>
        ) : p === page ? (
          <span key={p} aria-current="page" className={cn(cell, "bg-navy-900 text-white")}>
            {p}
          </span>
        ) : (
          <Link key={p} href={href(p)} aria-label={labels.page(p)} className={cn(cell, "hover:bg-grey-100")}>
            {p}
          </Link>
        ),
      )}
      {page < total && (
        <Link href={href(page + 1)} rel="next" aria-label={labels.next} className={cn(cell, "hover:bg-grey-100")}>
          <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      )}
    </nav>
  );
}
