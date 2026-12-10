"use client";

import { useState, useTransition } from "react";
import { localeInfo, locales } from "@/i18n/config";
import type { CruiseEdit } from "@/server/modules/catalog-admin/cruises";
import type { ActionState } from "../../action-state";
import { areaClass, inputClass, labelText, hintText, Message, primaryButton } from "../../form-bits";
import { card } from "../../ui";
import { saveCruiseAction } from "../actions";

const CATS = [
  ["standard", "Standard"],
  ["deluxe", "Deluxe"],
  ["ultraDeluxe", "Ultra deluxe"],
  ["luxury", "Luxury"],
] as const;
const ROOMS = ["Triple", "Double", "Single"];
const TEXTS = [
  ["schedule", "Departure days"],
  ["route", "Route"],
  ["pickup", "Pick-up"],
  ["hotel", "Hotels (land part)"],
] as const;

type Num = number | null;

/** Edits one cruise's extras: tour type, ships, prices per cabin and season, and facts per language. */
export function CruiseForm({ cruise }: { cruise: CruiseEdit }) {
  const [tourType, setTourType] = useState(cruise.tourType);
  const [ships, setShips] = useState(cruise.ships);
  const [prices, setPrices] = useState(cruise.prices);
  const [text, setText] = useState(cruise.text);
  const [lang, setLang] = useState<string>("en");
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();

  const setPrice = (c: string, season: "summer" | "winter", i: number, v: string) =>
    setPrices((p) => {
      const row = p[c] ?? { summer: [null, null, null], winter: [null, null, null] };
      const list: Num[] = [...row[season]];
      list[i] = v === "" ? null : Number(v);
      return { ...p, [c]: { ...row, [season]: list } };
    });

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setState(await saveCruiseAction(cruise.code, { tourType, ships, prices, text })));
      }}
    >
      <section className={`${card} grid gap-5 p-5 md:grid-cols-2`}>
        <label className="flex flex-col gap-1.5">
          <span className={labelText}>Tour type</span>
          <select
            className={inputClass}
            value={tourType}
            onChange={(e) => setTourType(e.target.value as CruiseEdit["tourType"])}
          >
            <option value="">Not shown</option>
            <option value="private">Private</option>
            <option value="smallGroup">Small group</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelText}>Ships</span>
          <textarea className={areaClass} rows={3} value={ships} onChange={(e) => setShips(e.target.value)} />
          <span className={hintText}>One ship per line.</span>
        </label>
      </section>

      <section className={`${card} p-5`}>
        <h2 className="text-base font-semibold text-admin-900">Prices per person in US dollars</h2>
        <p className={`${hintText} mt-1`}>
          Leave a box empty to show &ldquo;On request&rdquo;. A cabin class with no prices is hidden.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr>
                <th className="px-2 py-2 text-start font-semibold">Cabin class</th>
                {(["summer", "winter"] as const).flatMap((s) =>
                  ROOMS.map((r) => (
                    <th key={s + r} className="px-2 py-2 text-start font-semibold">
                      {s === "summer" ? "Summer" : "Winter"} · {r}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {CATS.map(([c, label]) => (
                <tr key={c}>
                  <th scope="row" className="px-2 py-2 text-start font-medium">
                    {label}
                  </th>
                  {(["summer", "winter"] as const).flatMap((s) =>
                    ROOMS.map((r, i) => (
                      <td key={s + r} className="px-2 py-2">
                        <input
                          type="number"
                          min={0}
                          inputMode="decimal"
                          aria-label={`${label}, ${s}, ${r}`}
                          className={`${inputClass} w-24`}
                          value={prices[c]?.[s][i] ?? ""}
                          onChange={(e) => setPrice(c, s, i, e.target.value)}
                        />
                      </td>
                    )),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-admin-900">Cruise facts</h2>
          <label className="flex items-center gap-2 text-sm">
            <span>Language</span>
            <select className={inputClass} value={lang} onChange={(e) => setLang(e.target.value)}>
              {locales.map((l) => (
                <option key={l} value={l}>
                  {localeInfo[l].englishName}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {TEXTS.map(([k, label]) => (
            <label key={k} className="flex flex-col gap-1.5">
              <span className={labelText}>{label}</span>
              <textarea
                dir={lang === "ar" ? "rtl" : "ltr"}
                className={areaClass}
                rows={3}
                value={text[lang]?.[k] ?? ""}
                onChange={(e) => setText((t) => ({ ...t, [lang]: { ...t[lang], [k]: e.target.value } }))}
              />
            </label>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-4">
        <button type="submit" className={primaryButton} disabled={pending}>
          {pending ? "Saving…" : "Save cruise"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}
