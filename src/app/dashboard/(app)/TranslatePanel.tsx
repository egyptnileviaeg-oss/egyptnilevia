"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Languages, LoaderCircle, TriangleAlert } from "lucide-react";
import { localeInfo, type Locale } from "@/i18n/config";
import type { LangState, LangStatus } from "@/server/modules/translate/entities";
import { hintText, primaryButton } from "./form-bits";
import { translateIntoAction, translationOverviewAction } from "./translate-actions";

const STATE: Record<LangState, { text: string; cls: string }> = {
  missing: { text: "Missing", cls: "border-grey-200 bg-white text-[#5a6b80]" },
  manual: { text: "Written by hand", cls: "border-admin-line bg-admin-bg text-admin-900" },
  translated: { text: "Translated", cls: "border-[#bbe5c8] bg-[#f0faf3] text-[#166534]" },
  outdated: { text: "Outdated", cls: "border-[#f5d0a9] bg-[#fff7ed] text-[#9a3412]" },
  edited: { text: "Edited after translation", cls: "border-admin-line bg-admin-bg text-admin-900" },
};
type Run = "idle" | "working" | "done" | "error" | "skipped";

/**
 * "Translate into All Languages" (D-070): translates the saved English text into every other language,
 * or one language at a time, and saves the results as drafts to review in each language tab.
 */
export function TranslatePanel({ kind, id, canEdit }: { kind: "product" | "article" | "page"; id: string; canEdit: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<{ enabled: boolean; hasEnglish: boolean; languages: LangStatus[] } | null>(null);
  const [runs, setRuns] = useState<Partial<Record<Locale, { run: Run; note?: string }>>>({});
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => translationOverviewAction(kind, id).then(setData), [kind, id]);
  useEffect(() => {
    load();
  }, [load]);

  async function translate(targets: Locale[]) {
    if (!data) return;
    const handEdited = data.languages.filter((l) => targets.includes(l.locale) && (l.state === "manual" || l.state === "edited"));
    let overwrite = false;
    if (handEdited.length) {
      overwrite = confirm(
        `${handEdited.map((l) => localeInfo[l.locale].englishName).join(", ")} ${handEdited.length > 1 ? "have" : "has"} text written or changed by hand. Replace it with a new translation?\n\nPress Cancel to keep it and translate only the other languages.`,
      );
    }
    const live = data.languages.filter((l) => targets.includes(l.locale) && l.live && (overwrite || !handEdited.includes(l)) && l.state !== "missing");
    if (live.length && !confirm(`${live.map((l) => localeInfo[l.locale].englishName).join(", ")} ${live.length > 1 ? "are" : "is"} live on the website and will show the new translation right away. Continue?`))
      return;
    setBusy(true);
    const queue = [...targets];
    setRuns(Object.fromEntries(targets.map((l) => [l, { run: "idle" }])));
    const worker = async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        if (!overwrite && handEdited.some((h) => h.locale === l)) {
          setRuns((r) => ({ ...r, [l!]: { run: "skipped", note: "kept" } }));
          continue;
        }
        setRuns((r) => ({ ...r, [l!]: { run: "working" } }));
        const res = await translateIntoAction(kind, id, l, overwrite, location.pathname).catch(() => ({
          status: "error" as const,
          message: "Connection lost.",
        }));
        setRuns((r) => ({
          ...r,
          [l!]:
            res.status === "done"
              ? { run: "done", note: res.check.length ? `check numbers or links in ${res.check.join(", ")}` : undefined }
              : res.status === "confirm"
                ? { run: "skipped", note: "kept" }
                : { run: "error", note: res.message },
        }));
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setBusy(false);
    await load();
    router.refresh();
  }

  if (!data) return null;
  const others = data.languages.map((l) => l.locale);
  const finished = Object.values(runs).filter((r) => r && r.run !== "idle" && r.run !== "working").length;
  const total = Object.keys(runs).length;
  const failed = Object.values(runs).filter((r) => r?.run === "error").length;
  const disabled = busy || !canEdit || !data.enabled || !data.hasEnglish;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-admin-line bg-white p-4" aria-label="Translations">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-admin-900">
            <Languages aria-hidden className="size-5 text-[#B99A65]" /> Translations
          </h2>
          <p className={hintText}>
            {!data.enabled
              ? "Automatic translation is off: add ANTHROPIC_API_KEY to the server settings."
              : !data.hasEnglish
                ? "Save the English text first: translations are made from it."
                : "Made from the saved English text, including the itinerary and extras. Prices, dates and codes stay the same. Results are saved as drafts to review in each language."}
          </p>
        </div>
        <button type="button" disabled={disabled} onClick={() => translate(others)} className={`${primaryButton} inline-flex items-center gap-2`}>
          {busy ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <Languages aria-hidden className="size-4" />}
          {busy ? `Translating… ${finished}/${total}` : "Translate into All Languages"}
        </button>
      </div>
      {total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-admin-bg" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={finished}>
          <div className="h-full rounded-full bg-[#167C80] transition-all" style={{ width: `${(finished / total) * 100}%` }} />
        </div>
      )}
      {!busy && total > 0 && (
        <p className={`text-sm ${failed ? "text-[#9a3412]" : "text-[#166534]"}`} role="status">
          {failed ? `${failed} language${failed > 1 ? "s" : ""} failed. Try them again below.` : "Translations saved as drafts. Review each language, then publish it."}
        </p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {data.languages.map((l) => {
          const r = runs[l.locale];
          return (
            <li key={l.locale} className="flex items-center justify-between gap-2 rounded-lg border border-admin-line px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-admin-900">
                  {localeInfo[l.locale].englishName}
                  {l.live && <span className="ms-1.5 text-xs font-normal text-[#5a6b80]">· live</span>}
                </p>
                <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-xs ${STATE[l.state].cls}`}>
                  {STATE[l.state].text}
                </span>
                {r?.note && (
                  <p className={`mt-1 text-xs ${r.run === "error" ? "text-[#9a3412]" : "text-[#5a6b80]"}`}>{r.note}</p>
                )}
              </div>
              {r?.run === "working" ? (
                <LoaderCircle aria-label="Translating" className="size-4 shrink-0 animate-spin text-admin-900" />
              ) : r?.run === "done" ? (
                <Check aria-label="Done" className="size-4 shrink-0 text-[#166534]" />
              ) : r?.run === "error" ? (
                <TriangleAlert aria-label="Failed" className="size-4 shrink-0 text-[#9a3412]" />
              ) : null}
              <button
                type="button"
                disabled={disabled}
                onClick={() => translate([l.locale])}
                className="shrink-0 rounded-full border border-admin-line px-3 py-1 text-xs font-medium text-admin-900 hover:border-admin-900 disabled:opacity-50"
              >
                {l.state === "missing" ? "Translate" : "Translate again"}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
