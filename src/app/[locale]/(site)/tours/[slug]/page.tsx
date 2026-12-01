import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductPage, productMetadata } from "@/components/public/ProductPage";
import { Skeleton } from "@/components/ui/States";
import { getMessages } from "@/i18n/dictionary";

type Props = PageProps<"/[locale]/tours/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return productMetadata("TOUR", decodeURIComponent(slug));
}

export default async function Page({ params }: Props) {
  const { locale, t } = await getMessages();
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] w-full" />}>
      {params.then(({ slug }) => (
        <ProductPage locale={locale} t={t} type="TOUR" slug={decodeURIComponent(slug)} />
      ))}
    </Suspense>
  );
}
