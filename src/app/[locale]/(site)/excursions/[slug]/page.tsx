import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductPage, productMetadata } from "@/components/public/ProductPage";
import { Skeleton } from "@/components/ui/States";
import { getMessages } from "@/i18n/dictionary";
import { getProduct } from "@/server/modules/public";

type Props = PageProps<"/[locale]/excursions/[slug]">;

/**
 * Blocking route (D-035): the record is looked up before anything streams, so an unknown or
 * unpublished slug answers with a real 404 status instead of a 200 with a noindex tag.
 */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return productMetadata("EXCURSION", decodeURIComponent(slug));
}

export default async function Page({ params }: Props) {
  const { locale, t } = await getMessages();
  const slug = decodeURIComponent((await params).slug);
  if (!(await getProduct(locale, "EXCURSION", slug))) notFound();
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] w-full" />}>
      <ProductPage locale={locale} t={t} type="EXCURSION" slug={slug} />
    </Suspense>
  );
}
