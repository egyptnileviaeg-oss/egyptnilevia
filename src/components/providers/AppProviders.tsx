"use client";

import { useRouter } from "next/navigation";
import { I18nProvider, RouterProvider } from "react-aria-components";
import type { ReactNode } from "react";

/** React Aria needs the locale (for RTL, dates, numbers) and the Next router (for link components). */
export function AppProviders({ locale, children }: { locale: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <I18nProvider locale={locale}>
      <RouterProvider navigate={router.push}>{children}</RouterProvider>
    </I18nProvider>
  );
}
