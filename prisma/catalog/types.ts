import type { Locale } from "../../src/i18n/config";

/** Text of one product in one language. Descriptions are original Egypt Nilevia wording. */
export type ProductText = { title: string; summary: string; description: string };

/**
 * A starter catalogue entry (D-058). Facts (places, duration, prices) were gathered from public
 * listings the owner chose; all wording is our own. Items and stops are keys into the shared
 * phrase lists in `phrases.ts`, translated once.
 */
export type CatalogEntry = {
  code: string;
  type: "TOUR" | "EXCURSION";
  slug: string;
  destination: string; // Destination.key
  categories: string[]; // Category.key
  hours?: number;
  days?: number;
  adult: number | null; // USD
  child?: number | null;
  perGroup?: boolean;
  stops: string[];
  included: string[];
  excluded: string[];
  source: string;
  text: Record<Locale, ProductText>;
};
