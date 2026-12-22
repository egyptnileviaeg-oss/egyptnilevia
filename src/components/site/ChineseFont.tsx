"use client";

import { Noto_Sans_SC } from "next/font/google";

/**
 * Noto Sans SC needs about 300 @font-face rules (95 KB compressed). They used to block the first paint of
 * every page in every language; as a component loaded only by Chinese pages, their stylesheet reaches
 * only those (D-073). globals.css names the family for `html:lang(zh)`.
 */
const notoSansSC = Noto_Sans_SC({ weight: ["400", "500", "700"], display: "swap", preload: false });

export default function ChineseFont() {
  return <span hidden className={notoSansSC.className} />;
}
