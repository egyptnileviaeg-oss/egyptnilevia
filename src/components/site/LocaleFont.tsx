"use client";

import dynamic from "next/dynamic";

/** Must be split off from a client component: imported by a server file, its CSS would join every page. */
const ChineseFont = dynamic(() => import("./ChineseFont"));

export function LocaleFont({ locale }: { locale: string }) {
  return locale === "zh" ? <ChineseFont /> : null;
}
