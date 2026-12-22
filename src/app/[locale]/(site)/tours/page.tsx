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

export async function generateMetadata({ searchParams }: PageProps<"/[locale]/tours">): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const meta = pageMeta({ locale, siteName: t.meta.siteName, ...t.seo.tours, path: "/tours" });
  const { page, filtered } = listState(parseFilters("TOUR", await searchParams));
  return pagedMeta(meta, {
    locale,
    path: "/tours",
    page,
    filtered,
    label: interpolate(t.seo.pageNumber, { page }),
  });
}

export default async function CataloguePage({ searchParams }: PageProps<"/[locale]/tours">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        hero
        image={await getPageHero("tours")}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.catalog.toursTitle }]}
        title={t.seo.toursHeading}
        intro={t.catalog.toursIntro}
      />
      <section className="container-page py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          {searchParams.then((sp) => (
            <Catalogue locale={locale} t={t} filters={parseFilters("TOUR", sp)} path={`/${locale}/tours`} />
          ))}
        </Suspense>
      </section>
    </>
  );
}
