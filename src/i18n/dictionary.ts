import { locale as localeParam } from "next/root-params";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import type { Messages } from "./messages/en";

const loaders: Record<Locale, () => Promise<{ default: Messages }>> = {
  en: () => import("./messages/en"),
  ar: () => import("./messages/ar"),
  ru: () => import("./messages/ru"),
  it: () => import("./messages/it"),
  de: () => import("./messages/de"),
  zh: () => import("./messages/zh"),
  es: () => import("./messages/es"),
  fr: () => import("./messages/fr"),
  pt: () => import("./messages/pt"),
  tr: () => import("./messages/tr"),
};

export async function loadMessages(locale: Locale): Promise<Messages> {
  return (await loaders[locale]()).default;
}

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
