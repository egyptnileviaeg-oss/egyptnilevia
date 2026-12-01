"use client";

import { Search } from "lucide-react";
import { useState } from "react";

type Option = { key: string; name: string };

/**
 * Journey finder under the hero. Every field maps to a real catalogue filter (`/tours` or `/excursions`
 * with destination, category and duration), so the search lands on matching results.
 */
export function HomeSearch({
  locale,
  destinations,
  categories,
  labels,
}: {
  locale: string;
  destinations: Option[];
  categories: Option[];
  labels: {
    form: string;
    type: string;
    tours: string;
    excursions: string;
    destination: string;
    anyDestination: string;
    category: string;
    anyCategory: string;
    duration: string;
    anyDuration: string;
    halfDay: string;
    fullDay: string;
    multiDay: string;
    search: string;
  };
}) {
  const [type, setType] = useState<"tours" | "excursions">("tours");
  const cell = "flex min-w-0 flex-1 flex-col gap-1 px-5 py-4 lg:px-6";
  const lab = "text-[0.65rem] font-medium tracking-[0.22em] text-grey-500 uppercase rtl:tracking-normal";
  const sel =
    "w-full cursor-pointer appearance-none bg-transparent font-display text-xl text-navy-900 outline-none focus-visible:underline";
  return (
    <form
      role="search"
      aria-label={labels.form}
      action={`/${locale}/${type}`}
      method="get"
      className="flex flex-col divide-y divide-grey-200 border border-grey-200 bg-white lg:flex-row lg:divide-x lg:divide-y-0 rtl:lg:divide-x-reverse"
    >
      <label className={cell}>
        <span className={lab}>{labels.type}</span>
        <select value={type} onChange={(e) => setType(e.target.value as "tours" | "excursions")} className={sel}>
          <option value="tours">{labels.tours}</option>
          <option value="excursions">{labels.excursions}</option>
        </select>
      </label>
      <label className={cell}>
        <span className={lab}>{labels.destination}</span>
        <select name="destination" defaultValue="" className={sel}>
          <option value="">{labels.anyDestination}</option>
          {destinations.map((d) => (
            <option key={d.key} value={d.key}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      {categories.length > 0 && (
        <label className={cell}>
          <span className={lab}>{labels.category}</span>
          <select name="category" defaultValue="" className={sel}>
            <option value="">{labels.anyCategory}</option>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={cell}>
        <span className={lab}>{labels.duration}</span>
        <select name="duration" defaultValue="" key={type} className={sel}>
          <option value="">{labels.anyDuration}</option>
          {type === "excursions" && <option value="half-day">{labels.halfDay}</option>}
          <option value="full-day">{labels.fullDay}</option>
          <option value="multi-day">{labels.multiDay}</option>
        </select>
      </label>
      <button
        type="submit"
        className="flex items-center justify-center gap-3 bg-navy-900 px-10 py-5 text-xs font-medium tracking-[0.22em] text-ivory-50 uppercase transition-colors hover:bg-navy-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 rtl:tracking-normal"
      >
        <Search aria-hidden className="size-4" />
        {labels.search}
      </button>
    </form>
  );
}
