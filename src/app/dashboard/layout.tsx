import type { Metadata, Viewport } from "next";
import "../globals.css";
import { fontVariables } from "../fonts";
import { AppProviders } from "@/components/providers/AppProviders";

/** Staff platform root (no locale prefix, English until Phase 8, never indexed). */
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "Dashboard · Egypt Nilevia", template: "%s · Egypt Nilevia Dashboard" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#011f42", colorScheme: "light" };

export default function DashboardRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={fontVariables}>
      <body className="min-h-dvh bg-grey-100">
        <AppProviders locale="en">{children}</AppProviders>
      </body>
    </html>
  );
}
