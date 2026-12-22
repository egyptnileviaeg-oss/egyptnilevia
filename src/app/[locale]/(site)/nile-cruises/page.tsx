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
}: PageProps<"/[locale]/nile-cruises">): Promise<Metadata> {
  const { locale, t } = await getMessages();
  const meta = pageMeta({ locale, siteName: t.meta.siteName, ...t.seo.cruises, path: "/nile-cruises" });
  const { page, filtered } = listState(parseFilters("TOUR", await searchParams));
  return pagedMeta(meta, {
    locale,
    path: "/nile-cruises",
    page,
    filtered,
    label: interpolate(t.seo.pageNumber, { page }),
  });
}

/** Nile cruises are tours in the "nile-cruises" category, shown on their own page (header link). */
export default async function CruisesPage({ searchParams }: PageProps<"/[locale]/nile-cruises">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        hero
        image={await getPageHero("cruises")}
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.lux.nav.cruises }]}
        title={t.seo.cruisesHeading}
        intro={t.lux.nav.cruisesIntro}
      />
      <section className="container-page py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          {searchParams.then((sp) => (
            <Catalogue locale={locale} t={t} filters={{ ...parseFilters("TOUR", sp), category: "nile-cruises" }} path={`/${locale}/nile-cruises`} />
          ))}
        </Suspense>
      </section>
    </>
  );
}
