"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { secondaryButton } from "../form-bits";

type Option = { value: string; label: string };
export type FilterField = { name: string; label: string; any?: string; options: Option[]; value?: string };

/** Every choice applies at once; only custom dates wait for the button, because they need two answers. */
export function AnalyticsFilters({
  base,
  fields,
  from,
  to,
  today,
  keep = {},
}: {
  base: string;
  fields: FilterField[];
  from: string;
  to: string;
  today: string;
  keep?: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? ""])));
  const [dates, setDates] = useState({ from, to });
  const go = (next: Record<string, string>, d = dates) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...keep, ...next })) if (v) q.set(k, v);
    if (next.range === "custom") {
      q.set("from", d.from);
      q.set("to", d.to);
    }
    start(() => router.push(`${base}?${q}`, { scroll: false }));
  };
  const box = "h-10 max-w-52 rounded-lg border border-admin-line bg-white px-3 text-sm";
  return (
    <form
      aria-label="Filters"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        go(values);
      }}
      className="flex flex-wrap items-end gap-3 rounded-2xl border border-admin-line bg-white p-4 text-sm shadow-card"
    >
      {fields.map((f) => (
        <label key={f.name} className="flex flex-col gap-1">
          <span className="text-xs font-medium text-grey-700">{f.label}</span>
          <select
            name={f.name}
            value={values[f.name]}
            onChange={(e) => {
              const next = { ...values, [f.name]: e.target.value };
              setValues(next);
              if (next.range !== "custom" || f.name !== "range") go(next);
            }}
            className={box}
          >
            {f.any && <option value="">{f.any}</option>}
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {values.range === "custom" && (
        <>
          {(["from", "to"] as const).map((k) => (
            <label key={k} className="flex flex-col gap-1">
              <span className="text-xs font-medium text-grey-700">{k === "from" ? "From" : "To"}</span>
              <input
                type="date"
                required
                max={today}
                value={dates[k]}
                onChange={(e) => setDates({ ...dates, [k]: e.target.value })}
                className={box}
              />
            </label>
          ))}
          <button type="submit" className={`${secondaryButton} h-10`}>
            Show
          </button>
        </>
      )}
      <span role="status" className="self-center text-xs text-grey-500">
        {pending ? "Loading…" : ""}
      </span>
    </form>
  );
}
