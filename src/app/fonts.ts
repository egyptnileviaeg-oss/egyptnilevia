import { Noto_Naskh_Arabic, Noto_Sans, Noto_Sans_Arabic, Oswald } from "next/font/google";

/**
 * Typography: Oswald for headings, Noto Sans for all other text. Only the Latin files are preloaded;
 * Cyrillic, extended Latin and Arabic load on pages that use those characters (unicode-range). Simplified
 * Chinese is a separate stylesheet loaded on Chinese pages only (components/site/ChineseFont.tsx, D-073).
 */
export const oswald = Oswald({
  subsets: ["latin"],
  // Variable font: one file per script covers every weight (smaller than four static files).
  variable: "--font-oswald",
  display: "swap",
});

export const notoSans = Noto_Sans({
  subsets: ["latin"],
  variable: "--font-noto-sans",
  display: "swap",
});

export const notoSansArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-sans-arabic",
  display: "swap",
  preload: false,
});

export const notoNaskhArabic = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-naskh-arabic",
  display: "swap",
  preload: false,
});

export const fontVariables = [oswald, notoSans, notoSansArabic, notoNaskhArabic]
  .map((f) => f.variable)
  .join(" ");
