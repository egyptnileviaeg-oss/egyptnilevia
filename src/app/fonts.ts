import { Noto_Naskh_Arabic, Noto_Sans, Noto_Sans_Arabic, Noto_Sans_SC, Noto_Serif, Noto_Serif_SC } from "next/font/google";

/**
 * Typography: Noto Serif for headings, Noto Sans for all other text. Latin and Cyrillic are preloaded;
 * Arabic and Simplified Chinese faces load only on pages that use those characters (unicode-range).
 */
export const notoSerif = Noto_Serif({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-serif",
  display: "swap",
});

export const notoSans = Noto_Sans({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans",
  display: "swap",
});

export const notoSansArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-arabic",
  display: "swap",
  preload: false,
});

export const notoNaskhArabic = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-naskh-arabic",
  display: "swap",
  preload: false,
});

export const notoSansSC = Noto_Sans_SC({
  weight: ["400", "500", "700"],
  variable: "--font-noto-sans-sc",
  display: "swap",
  preload: false,
});

export const notoSerifSC = Noto_Serif_SC({
  weight: ["400", "500", "700"],
  variable: "--font-noto-serif-sc",
  display: "swap",
  preload: false,
});

export const fontVariables = [notoSerif, notoSans, notoSansArabic, notoNaskhArabic, notoSansSC, notoSerifSC]
  .map((f) => f.variable)
  .join(" ");
