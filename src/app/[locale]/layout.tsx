import type { Metadata, Viewport } from "next";
import "../globals.css";
import { fontVariables } from "../fonts";
import { AppProviders } from "@/components/providers/AppProviders";
import { localeDir, localeInfo, locales } from "@/i18n/config";
import { Suspense } from "react";
import { PageViews } from "@/components/public/PageViews";
import { SiteAnalytics } from "@/components/public/SiteAnalytics";
import { LocaleFont } from "@/components/site/LocaleFont";
import { WebMcpTools } from "@/components/public/WebMcpTools";
import { getMessages } from "@/i18n/dictionary";
import { getSiteIntegrations } from "@/server/modules/public";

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
    twitter: { card: "summary_large_image" },
  };
}

async function Analytics() {
  const [{ gaId, gtmId }, { t }] = await Promise.all([
    getSiteIntegrations().catch(() => ({ gaId: null, gtmId: null })),
    getMessages(),
  ]);
  // The consent banner always shows: the website's own page views (D-075) need the same permission.
  return (
    <>
      <SiteAnalytics id={gaId} gtmId={gtmId} labels={t.consent} />
      <PageViews />
    </>
  );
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
        <WebMcpTools locale={locale} />
        <LocaleFont locale={locale} />
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
