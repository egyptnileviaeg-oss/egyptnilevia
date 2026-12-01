import type { Metadata } from "next";
import { Suspense } from "react";
import { DestinationCard } from "@/components/public/Cards";
import { PageHeader } from "@/components/public/PageHeader";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { sameInAll } from "@/lib/seo";
import { getDestinations } from "@/server/modules/public";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return {
    title: t.destinations.title,
    description: t.destinations.intro,
    alternates: sameInAll(locale, "/destinations"),
  };
}

export default async function DestinationsPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.destinations.title }]}
        title={t.destinations.title}
        intro={t.destinations.intro}
      />
      <section className="container-page py-12 lg:py-16">
        <Suspense fallback={<GridSkeleton />}>
          <DestinationGrid locale={locale} t={t} />
        </Suspense>
      </section>
    </>
  );
}

async function DestinationGrid({ locale, t }: { locale: Locale; t: Messages }) {
  const list = await getDestinations(locale);
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {list.map((d, i) => (
        <li key={d.id}>
          <DestinationCard d={d} locale={locale} t={t} index={i} />
        </li>
      ))}
    </ul>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/4] w-full" />
      ))}
    </div>
  );
}
