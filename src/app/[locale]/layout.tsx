import type { Metadata, Viewport } from "next";
import "../globals.css";
import { fontVariables } from "../fonts";
import { AppProviders } from "@/components/providers/AppProviders";
import { localeDir, localeInfo, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return {
    metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
    title: { default: t.meta.siteName, template: `%s · ${t.meta.siteName}` },
    description: t.meta.description,
    applicationName: t.meta.siteName,
    openGraph: { siteName: t.meta.siteName, locale: localeInfo[locale].hreflang, type: "website" },
  };
}

export const viewport: Viewport = {
  themeColor: "#011f42",
  colorScheme: "light",
};

export default async function LocaleRootLayout({ children }: LayoutProps<"/[locale]">) {
  const { locale } = await getMessages();
  return (
    <html lang={localeInfo[locale].hreflang} dir={localeDir(locale)} className={fontVariables}>
      <body className="flex min-h-dvh flex-col">
        <AppProviders locale={localeInfo[locale].hreflang}>{children}</AppProviders>
      </body>
    </html>
  );
}
