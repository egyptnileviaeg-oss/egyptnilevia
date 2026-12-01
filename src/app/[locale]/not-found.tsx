import { SiteChrome } from "@/components/site/SiteChrome";
import { ButtonLink } from "@/components/ui/Button";
import { getMessages } from "@/i18n/dictionary";

export default async function NotFound() {
  const { locale, t } = await getMessages();
  return (
    <SiteChrome>
      <div className="container-page flex min-h-[60vh] flex-col items-start justify-center gap-5 py-24">
        <p className="eyebrow text-grey-500">404</p>
        <h1 className="text-display-lg text-navy-900">{t.notFound.title}</h1>
        <p className="max-w-xl text-grey-700">{t.notFound.body}</p>
        <ButtonLink href={`/${locale}`} variant="secondary">
          {t.notFound.back}
        </ButtonLink>
      </div>
    </SiteChrome>
  );
}
