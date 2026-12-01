export const locales = ["en", "ar", "ru", "it", "de", "zh", "es"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const LOCALE_COOKIE = "NEXT_LOCALE";
export const CURRENCY_COOKIE = "NLV_CURRENCY";

/** Metadata for each supported locale. `hreflang` uses BCP 47 tags (zh = Simplified Chinese). */
export const localeInfo: Record<
  Locale,
  { nativeName: string; englishName: string; dir: "ltr" | "rtl"; hreflang: string }
> = {
  en: { nativeName: "English", englishName: "English", dir: "ltr", hreflang: "en" },
  ar: { nativeName: "العربية", englishName: "Arabic", dir: "rtl", hreflang: "ar" },
  ru: { nativeName: "Русский", englishName: "Russian", dir: "ltr", hreflang: "ru" },
  it: { nativeName: "Italiano", englishName: "Italian", dir: "ltr", hreflang: "it" },
  de: { nativeName: "Deutsch", englishName: "German", dir: "ltr", hreflang: "de" },
  zh: { nativeName: "简体中文", englishName: "Chinese (Simplified)", dir: "ltr", hreflang: "zh-Hans" },
  es: { nativeName: "Español", englishName: "Spanish", dir: "ltr", hreflang: "es" },
};

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

export function localeDir(locale: Locale): "ltr" | "rtl" {
  return localeInfo[locale].dir;
}

/** Display currencies offered in the header selector. Charges use each product's base currency (D-003, Q3). */
export const displayCurrencies = ["USD", "EUR", "GBP", "EGP"] as const;
export type DisplayCurrency = (typeof displayCurrencies)[number];
export const defaultCurrency: DisplayCurrency = "USD";
export function isDisplayCurrency(value: string | undefined | null): value is DisplayCurrency {
  return !!value && (displayCurrencies as readonly string[]).includes(value);
}
