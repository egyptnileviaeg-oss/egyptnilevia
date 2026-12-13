"use client";

import { CalendarRange, Compass, MapPin, Search, Sparkles } from "lucide-react";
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
  const cell = "relative flex min-w-0 flex-1 items-center gap-3 px-5 py-3.5 lg:px-6";
  const lab = "block text-[0.68rem] font-medium tracking-[0.08em] text-grey-500 rtl:tracking-normal";
  const sel =
    "w-full cursor-pointer appearance-none bg-transparent text-[0.95rem] font-semibold text-navy-900 outline-none focus-visible:underline";
  const icon = "size-5 shrink-0 text-navy-900/70";
  return (
    <form
      role="search"
      aria-label={labels.form}
      // WebMCP declarative tool: lets in-browser agents use this form.
      {...{ toolname: "find_trips", tooldescription: "Find Egypt Nilevia tours or excursions by destination and theme." }}
      action={`/${locale}/${type}`}
      method="get"
      className="flex flex-col divide-y divide-grey-200 overflow-hidden rounded-2xl border border-grey-200 bg-white p-2 shadow-[0_24px_60px_-28px_rgba(7,27,48,0.45)] lg:flex-row lg:items-center lg:divide-x lg:divide-y-0 rtl:lg:divide-x-reverse"
    >
      <label className={cell}>
        <Compass aria-hidden className={icon} />
        <span className="min-w-0 flex-1">
        <span className={lab}>{labels.type}</span>
        <select value={type} onChange={(e) => setType(e.target.value as "tours" | "excursions")} className={sel}>
          <option value="tours">{labels.tours}</option>
          <option value="excursions">{labels.excursions}</option>
        </select>
        </span>
      </label>
      <label className={cell}>
        <MapPin aria-hidden className={icon} />
        <span className="min-w-0 flex-1">
        <span className={lab}>{labels.destination}</span>
        <select name="destination" defaultValue="" className={sel}>
          <option value="">{labels.anyDestination}</option>
          {destinations.map((d) => (
            <option key={d.key} value={d.key}>
              {d.name}
            </option>
          ))}
        </select>
        </span>
      </label>
      {categories.length > 0 && (
        <label className={cell}>
          <Sparkles aria-hidden className={icon} />
          <span className="min-w-0 flex-1">
          <span className={lab}>{labels.category}</span>
          <select name="category" defaultValue="" className={sel}>
            <option value="">{labels.anyCategory}</option>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
          </span>
        </label>
      )}
      <label className={cell}>
        <CalendarRange aria-hidden className={icon} />
        <span className="min-w-0 flex-1">
        <span className={lab}>{labels.duration}</span>
        <select name="duration" defaultValue="" key={type} className={sel}>
          <option value="">{labels.anyDuration}</option>
          {type === "excursions" && <option value="half-day">{labels.halfDay}</option>}
          <option value="full-day">{labels.fullDay}</option>
          <option value="multi-day">{labels.multiDay}</option>
        </select>
        </span>
      </label>
      <div className="p-2 lg:!border-0 lg:ps-3">
        <button
          type="submit"
          className="flex h-13 w-full items-center justify-center gap-3 rounded-full bg-navy-900 px-8 text-sm font-medium text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 lg:w-auto"
        >
          <Search aria-hidden className="size-4" />
          {labels.search}
        </button>
      </div>
    </form>
  );
}
