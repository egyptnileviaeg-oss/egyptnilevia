import { localeInfo } from "../src/i18n/config";

/** Languages the demo seed content is written in. Newer site languages (fr, pt, tr) get content from SQL imports. */
export const locales = ["en", "ar", "ru", "it", "de", "zh", "es"] as const;
export type Locale = (typeof locales)[number];
export { localeInfo };
