import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalogue, listState, parseFilters } from "@/components/public/Catalogue";
import { PageHeader } from "@/components/public/PageHeader";
import { Skeleton } from "@/components/ui/States";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { pagedMeta, pageMeta } from "@/lib/seo";
import { getPageHero } from "@/server/modules/public";

/** Reads the page's banner photo before rendering, like the other content pages. */
export const instant = false;

export async function generateMetadata({
  searchParams,
}: PageProps<"/[locale]/excursions">): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const meta = pageMeta({ locale, siteName: t.meta.siteName, ...t.seo.excursions, path: "/excursions" });
  const { page, filtered } = listState(parseFilters("EXCURSION", await searchParams));
  return pagedMeta(meta, {
    locale,
    path: "/excursions",
    page,
    filtered,
    label: interpolate(t.seo.pageNumber, { page }),
  });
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
        title={t.seo.excursionsHeading}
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
