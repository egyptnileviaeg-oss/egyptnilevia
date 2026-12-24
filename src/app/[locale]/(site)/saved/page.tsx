import type { Metadata } from "next";
import { Suspense } from "react";
import { Heart, LogIn } from "lucide-react";
import { ProductCard } from "@/components/public/Cards";
import { PageHeader } from "@/components/public/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { getSession } from "@/server/modules/auth/session";
import { getProductCards } from "@/server/modules/public";
import { listFavoriteIds } from "@/server/modules/public/forms";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.saved.title, robots: { index: false } };
}

export default async function SavedPage() {
  const { locale, t } = await getMessages();
  return (
    <>
      <PageHeader
        crumbLabel={t.site.breadcrumb}
        crumbs={[{ href: `/${locale}`, label: t.nav.home }, { label: t.saved.title }]}
        title={t.saved.title}
        intro={t.saved.intro}
      />
      <div className="container-page py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <SavedList locale={locale} t={t} />
        </Suspense>
      </div>
    </>
  );
}

/** Favourites belong to a customer account, so they follow the traveller across devices. */
async function SavedList({ locale, t }: { locale: Locale; t: Messages }) {
  const session = await getSession();
  if (!session || session.user.kind !== "CUSTOMER") {
    return (
      <EmptyState
        icon={LogIn}
        title={t.saved.signInTitle}
        description={t.saved.signInBody}
        className="border border-grey-200"
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink rel="nofollow" href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/saved`)}`}>
              {t.header.login}
            </ButtonLink>
            <ButtonLink href={`/${locale}/register`} variant="secondary">
              {t.header.register}
            </ButtonLink>
          </div>
        }
      />
    );
  }
  const [ids, cards] = await Promise.all([listFavoriteIds(session.user.id), getProductCards(locale)]);
  const byId = new Map(cards.map((c) => [c.id, c]));
  // Only experiences still published in this language are listed.
  const saved = ids.flatMap((id) => byId.get(id) ?? []);
  if (saved.length === 0) {
    return (
      <EmptyState
        icon={Heart}
        title={t.saved.emptyTitle}
        description={t.saved.emptyBody}
        className="border border-grey-200"
        action={<ButtonLink href={`/${locale}/excursions`}>{t.saved.browse}</ButtonLink>}
      />
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {saved.map((p) => (
        <li key={p.id}>
          <ProductCard p={p} locale={locale} t={t} />
        </li>
      ))}
    </ul>
  );
}
