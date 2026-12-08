"use client";

import { useState, useTransition } from "react";
import { localeInfo, locales } from "@/i18n/config";
import type { ActionState } from "../../action-state";
import { hintText, inputClass, labelText, Message, primaryButton, secondaryButton } from "../../form-bits";
import { importTranslationsAction } from "./actions";

/** Download the texts of tours, excursions and itinerary stops for one language, and upload them translated. */
export function TranslationFiles({ canImport }: { canImport: boolean }) {
  const [locale, setLocale] = useState<string>(locales.find((l) => l !== "en") ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-admin-line bg-white p-5">
      <p className={hintText}>
        Download a spreadsheet (CSV) with every English text of tours, excursions and itinerary stops and the current
        translation. Fill in the last column, then upload it. A text is only changed when all of its parts are translated.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Language</span>
          <select value={locale} onChange={(e) => setLocale(e.target.value)} className={inputClass}>
            {locales
              .filter((l) => l !== "en")
              .map((l) => (
                <option key={l} value={l}>
                  {localeInfo[l].englishName}
                </option>
              ))}
          </select>
        </label>
        <a href={`/api/dashboard/translations/export?locale=${locale}`} className={secondaryButton}>
          Download file
        </a>
      </div>
      {canImport && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return setState({ status: "error", message: "Choose the translated file first." });
            start(async () => setState(await importTranslationsAction(locale, await file.text())));
          }}
        >
          <label className="flex flex-col gap-1">
            <span className={labelText}>Translated file (.csv)</span>
            <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
          </label>
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Importing…" : `Import ${localeInfo[locale as keyof typeof localeInfo]?.englishName ?? ""}`}
          </button>
        </form>
      )}
      <Message state={state} />
    </div>
  );
}
