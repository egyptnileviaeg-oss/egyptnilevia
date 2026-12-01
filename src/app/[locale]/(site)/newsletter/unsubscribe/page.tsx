import type { Metadata } from "next";
import { Suspense } from "react";
import { NewsletterTokenForm } from "@/components/public/forms/NewsletterTokenForm";
import { getMessages } from "@/i18n/dictionary";

type Props = PageProps<"/[locale]/newsletter/unsubscribe">;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return {
    title: { title: t.newsletter.unsubscribeTitle, body: t.newsletter.unsubscribeBody }.title,
    robots: { index: false, follow: false },
  };
}

export default async function NewsletterUnsubscribePage({ searchParams }: Props) {
  const { t } = await getMessages();
  const labels = {
    ask: { title: t.newsletter.unsubscribeTitle, body: t.newsletter.unsubscribeBody },
    done: { title: t.newsletter.unsubscribedTitle, body: t.newsletter.unsubscribedBody },
    invalid: { title: t.newsletter.invalidTitle, body: t.newsletter.invalidBody },
    button: t.newsletter.unsubscribeButton,
    sending: t.forms.sending,
  };
  return (
    <div className="container-page max-w-2xl py-16 lg:py-24">
      <Suspense>
        {searchParams.then((sp) => (
          <NewsletterTokenForm
            mode="unsubscribe"
            token={typeof sp.token === "string" ? sp.token : ""}
            labels={labels}
          />
        ))}
      </Suspense>
    </div>
  );
}
