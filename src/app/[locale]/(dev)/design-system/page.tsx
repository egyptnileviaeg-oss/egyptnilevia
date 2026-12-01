import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignSystemGallery } from "./Gallery";
import { getMessages } from "@/i18n/dictionary";
import { localeInfo } from "@/i18n/config";

export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

/**
 * Component preview for review and automated accessibility checks.
 * Disabled in production unless ENABLE_DESIGN_PREVIEW=true (never linked from the site).
 */
export default async function DesignSystemPage() {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DESIGN_PREVIEW !== "true") notFound();
  const { locale, t } = await getMessages();
  return <DesignSystemGallery locale={locale} intlLocale={localeInfo[locale].hreflang} t={t} />;
}
