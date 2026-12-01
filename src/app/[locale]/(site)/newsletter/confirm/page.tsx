import type { Metadata } from "next";
import { Suspense } from "react";
import { NewsletterTokenForm } from "@/components/public/forms/NewsletterTokenForm";
import { getMessages } from "@/i18n/dictionary";

type Props = PageProps<"/[locale]/newsletter/confirm">;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return {
    title: { title: t.newsletter.confirmTitle, body: t.newsletter.confirmBody }.title,
    robots: { index: false, follow: false },
  };
}

export default async function NewsletterConfirmPage({ searchParams }: Props) {
  const { t } = await getMessages();
  const labels = {
    ask: { title: t.newsletter.confirmTitle, body: t.newsletter.confirmBody },
    done: { title: t.newsletter.confirmedTitle, body: t.newsletter.confirmedBody },
    invalid: { title: t.newsletter.invalidTitle, body: t.newsletter.invalidBody },
    button: t.newsletter.confirmButton,
    sending: t.forms.sending,
  };
  return (
    <div className="container-page max-w-2xl py-16 lg:py-24">
      <Suspense>
        {searchParams.then((sp) => (
          <NewsletterTokenForm
            mode="confirm"
            token={typeof sp.token === "string" ? sp.token : ""}
            labels={labels}
          />
        ))}
      </Suspense>
    </div>
  );
}
