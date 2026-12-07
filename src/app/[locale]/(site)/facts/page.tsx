import type { Metadata } from "next";
import { Suspense } from "react";
import { cmsPageMetadata, CmsPage, PageSkeleton } from "@/components/public/ContentPages";
import { getMessages } from "@/i18n/dictionary";

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 by the proxy. */
export const instant = false;

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("facts", "/facts");
}

/** Egypt facts (D-067): a CMS page edited in Dashboard → Content → Website Pages. */
export default async function FactsPage() {
  const { locale, t } = await getMessages();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CmsPage pageKey="facts" locale={locale} t={t} />
    </Suspense>
  );
}
