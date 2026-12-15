"use client";

import { startNavProgress } from "@/components/ui/NavProgress";
import { useRouter } from "next/navigation";

/** Sort dropdown above the results: changing it opens the same list with the new order (the filter form also sorts without JavaScript). */
export function SortSelect({ id, label, value, options }: { id: string; label: string; value: string; options: { value: string; label: string; href: string }[] }) {
  const router = useRouter();
  const navigate = (...a: Parameters<typeof router.push>) => {
    startNavProgress();
    router.push(...a);
  };
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm text-grey-600">
      <span className="sr-only sm:not-sr-only">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(e) => {
          const o = options.find((x) => x.value === e.target.value);
          if (o) navigate(o.href, { scroll: false });
        }}
        className="rounded-full border border-grey-300 bg-white py-2 ps-4 pe-9 text-sm font-medium text-navy-900 outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600/30"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
