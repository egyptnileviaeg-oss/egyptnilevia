import type { CatalogEntry, ProductText } from "./types";

export type T = [string, string, string];
/** Texts in order: en, ar, ru, it, de, zh, es — each [title, summary, description]. */
export const tx = (...v: [T, T, T, T, T, T, T]) =>
  Object.fromEntries(
    (["en", "ar", "ru", "it", "de", "zh", "es"] as const).map((l, i) => [
      l,
      { title: v[i]![0], summary: v[i]![1], description: v[i]![2] } satisfies ProductText,
    ]),
  ) as CatalogEntry["text"];
