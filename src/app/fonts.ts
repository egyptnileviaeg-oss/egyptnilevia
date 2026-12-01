import { Cairo, Cinzel, Cormorant_Garamond, Inter } from "next/font/google";

/** Display serif (headlines ≥ 32px). Latin + Cyrillic. */
export const cormorant = Cormorant_Garamond({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600"],
  variable: "--font-cormorant",
  display: "swap",
});

/** UI and body sans. Latin + Cyrillic, tabular numerals available. */
export const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

/** Short uppercase Latin labels only (no lowercase, no Cyrillic). Not preloaded. */
export const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-cinzel",
  display: "swap",
  preload: false,
});

/** Arabic interface and headings. Not preloaded on non-Arabic pages; unicode-range keeps it off the wire. */
export const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cairo",
  display: "swap",
  preload: false,
});

export const fontVariables = [cormorant.variable, inter.variable, cinzel.variable, cairo.variable].join(" ");
