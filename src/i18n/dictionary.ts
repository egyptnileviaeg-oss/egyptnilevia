import { locale as localeParam } from "next/root-params";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import { loadMessages } from "./load";
import type { Messages } from "./messages/en";

export { loadMessages };

/** Current request locale from the `[locale]` root segment. 404 for unknown locales. */
export async function getLocale(): Promise<Locale> {
  const value = await localeParam();
  if (!isLocale(value)) notFound();
  return value;
}

export async function getMessages(): Promise<{ locale: Locale; t: Messages }> {
  const locale = await getLocale();
  return { locale, t: await loadMessages(locale) };
}
