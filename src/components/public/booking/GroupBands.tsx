import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { money } from "../format";

export type GroupBand = { min: number; max: number | null; amount: string };

/** Group price bands per person (D-068); the band of the current group is highlighted. */
export function GroupBands({
  bands,
  currency,
  locale,
  t,
  group,
}: {
  bands: GroupBand[];
  currency: string;
  locale: Locale;
  t: Messages["booking"];
  group?: number;
}) {
  if (bands.length === 0) return null;
  return (
    <div className="mt-5 border border-grey-200 bg-white p-4" data-testid="group-prices">
      <p className="text-sm font-semibold text-navy-900">{t.groupPrices}</p>
      <ul className="mt-2 divide-y divide-grey-200 text-sm">
        {bands.map((b) => {
          const mine = group != null && group >= b.min && (b.max == null || group <= b.max);
          return (
            <li key={b.min} className={`flex justify-between gap-3 py-1.5 ${mine ? "font-semibold text-navy-900" : "text-grey-700"}`}>
              <span>
                {b.max == null ? interpolate(t.groupFrom, { min: b.min }) : interpolate(t.groupRange, { min: b.min, max: b.max })}
                {mine && <span className="ms-2 text-xs text-teal-700">({t.yourBand})</span>}
              </span>
              <span>
                <bdi>{money(b.amount, currency, locale)}</bdi> {t.perPerson}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-grey-500">{t.groupNote}</p>
    </div>
  );
}
