import type { Metadata, Viewport } from "next";
import "../globals.css";
import { fontVariables } from "../fonts";
import { AppProviders } from "@/components/providers/AppProviders";
import { DashboardTranslator, dashboardLanguageScript } from "@/components/dashboard/DashboardLanguage";

/** Staff platform root (no locale prefix, English or Arabic (D-069), never indexed). */
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "Dashboard · Egypt Nilevia", template: "%s · Egypt Nilevia Dashboard" },
  robots: { index: false, follow: false },
  // Installable app for staff only (D-066); the public website has no manifest.
  manifest: "/dashboard.webmanifest",
  appleWebApp: { capable: true, title: "Nilevia Admin", statusBarStyle: "default" },
  icons: { apple: "/icons/pwa-192.png" },
};

export const viewport: Viewport = { themeColor: "#0d2c45", colorScheme: "light" };

export default function DashboardRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={fontVariables} suppressHydrationWarning>
      <body className="min-h-dvh bg-grey-100">
        {/* English/Arabic dashboard switch (D-069): direction is set before paint. */}
        <script dangerouslySetInnerHTML={{ __html: dashboardLanguageScript }} />
        {/* Android Chrome can fire beforeinstallprompt before the app's scripts load: keep it for "Install app". */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__nvInstall=e;dispatchEvent(new Event('nv-install'))});",
          }}
        />
        <AppProviders locale="en">
          {children}
          <DashboardTranslator />
        </AppProviders>
      </body>
    </html>
  );
}
