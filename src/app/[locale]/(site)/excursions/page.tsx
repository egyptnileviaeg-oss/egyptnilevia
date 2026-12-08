import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalogue, parseFilters } from "@/components/public/Catalogue";
import { PageHeader } from "@/components/public/PageHeader";
import { Skeleton } from "@/components/ui/States";
import { getMessages } from "@/i18n/dictionary";
import { sameInAll } from "@/lib/seo";
import { getPageHero } from "@/server/modules/public";

/** Reads the page's banner photo before rendering, like the other content pages. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return {
    title: t.catalog.excursionsTitle,
    description: t.catalog.excursionsIntro,
    alternates: sameInAll(locale, "/excursions"),
  };
}

export default async function CataloguePage({ searchParams }: PageProps<"/[locale]/excursions">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        hero
        image={await getPageHero("excursions")}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.catalog.excursionsTitle }]}
        title={t.catalog.excursionsTitle}
        intro={t.catalog.excursionsIntro}
      />
      <section className="container-page py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          {searchParams.then((sp) => (
            <Catalogue
              locale={locale}
              t={t}
              filters={parseFilters("EXCURSION", sp)}
              path={`/${locale}/excursions`}
            />
          ))}
        </Suspense>
      </section>
    </>
  );
}
