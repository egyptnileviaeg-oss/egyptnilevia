"use client";

import { useState } from "react";

type Point = { key: string; label: string; views: number; visitors: number };
/** Validated pair for the white dashboard cards (contrast and colour-blind separation). */
const SERIES = [
  { id: "views", label: "Page views", color: "#008f86" },
  { id: "visitors", label: "Unique visitors", color: "#b8791a" },
] as const;

/** A round number at or above the highest value, so the grid reads easily. */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 5, 10].map((m) => m * p).find((m) => m >= v)!;
}

/** Views and visitors over time. Pointer or arrow keys show the figures of one period. */
export function TrendChart({ points, label }: { points: Point[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...points.map((p) => p.views), 0));
  const last = points.length - 1;
  const x = (i: number) => (last === 0 ? 50 : (i / last) * 100);
  const y = (v: number) => 100 - (v / max) * 100;
  const at = active === null ? null : points[Math.min(active, last)]!;
  const fmt = (v: number) => v.toLocaleString("en-US");
  return (
    <div>
      <ul className="flex flex-wrap gap-4 text-xs text-grey-700">
        {SERIES.map((s) => (
          <li key={s.id} className="flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
      <div dir="ltr" className="mt-3 flex gap-2">
        <div aria-hidden className="flex h-56 flex-col justify-between text-end text-xs text-grey-500 tabular-nums">
          {[max, max / 2, 0].map((v) => (
            <span key={v} className="-my-2 leading-4">
              {fmt(v)}
            </span>
          ))}
        </div>
        <div
          role="img"
          tabIndex={0}
          aria-label={label}
          className="relative h-56 min-w-0 flex-1 touch-pan-y rounded-sm"
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setActive(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width) * last))));
          }}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            setActive((i) => Math.max(0, Math.min(last, (i ?? (step > 0 ? -1 : last + 1)) + step)));
          }}
        >
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {[0, 50, 100].map((g) => (
              <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="#e4e9ee" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            {at && (
              <line x1={x(points.indexOf(at))} x2={x(points.indexOf(at))} y1="0" y2="100" stroke="#5b6b7d" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            )}
            {last > 0 &&
              SERIES.map((s) => (
                <polyline
                  key={s.id}
                  points={points.map((p, i) => `${x(i)},${y(p[s.id])}`).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          </svg>
          {(at ? [at] : last === 0 ? points : []).map((p) =>
            SERIES.map((s) => (
              <span
                key={s.id}
                aria-hidden
                className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                style={{ left: `${x(points.indexOf(p))}%`, top: `${y(p[s.id])}%`, background: s.color }}
              />
            )),
          )}
          {at && (
            <div
              className="pointer-events-none absolute top-1 z-10 w-max rounded-lg border border-admin-line bg-white px-3 py-2 text-xs shadow-lift"
              style={
                x(points.indexOf(at)) > 55
                  ? { right: `calc(${100 - x(points.indexOf(at))}% + 10px)` }
                  : { left: `calc(${x(points.indexOf(at))}% + 10px)` }
              }
            >
              <p className="font-semibold text-admin-900">{at.label}</p>
              {SERIES.map((s) => (
                <p key={s.id} className="mt-1 flex items-center gap-1.5 text-grey-700">
                  <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
                  <span>{s.label}</span>
                  <strong className="ms-auto ps-3 text-admin-900 tabular-nums">{fmt(at[s.id])}</strong>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      <div aria-hidden dir="ltr" className="mt-2 flex justify-between ps-8 text-xs text-grey-500">
        <span>{points[0]!.label}</span>
        {last > 1 && <span>{points[Math.floor(last / 2)]!.label}</span>}
        {last > 0 && <span>{points[last]!.label}</span>}
      </div>
      <p role="status" className="sr-only">
        {at ? `${at.label}: ${fmt(at.views)} page views, ${fmt(at.visitors)} unique visitors` : ""}
      </p>
    </div>
  );
}
