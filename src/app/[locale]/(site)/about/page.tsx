import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CmsPage, cmsPageMetadata, PageSkeleton } from "@/components/public/ContentPages";
import { ButtonLink } from "@/components/ui/Button";
import { getMessages } from "@/i18n/dictionary";
import { getPage } from "@/server/modules/public";

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 by the proxy. */
export const instant = false;

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("about", "/about");
}

export default async function AboutPage() {
  const { locale, t } = await getMessages();
  if (!(await getPage(locale, "about"))) notFound();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CmsPage pageKey="about" locale={locale} t={t}>
        <div className="mt-12 flex flex-wrap gap-3">
          <ButtonLink href={`/${locale}/tailor-made-tours`}>{t.home.ctaDesign}</ButtonLink>
          <ButtonLink href={`/${locale}/contact`} variant="secondary">
            {t.pages.contactUs}
          </ButtonLink>
        </div>
      </CmsPage>
    </Suspense>
  );
}
