import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getMessages } from "@/i18n/dictionary";
import { AuthPanel } from "../AuthPanel";
import { RedirectIfSignedIn } from "../RedirectIfSignedIn";
import { SignInForm } from "../AuthForms";
import { authLabels, noindex } from "../labels";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.auth.signInTitle, ...noindex };
}

export default async function LoginPage() {
  const { locale, t } = await getMessages();
  return (
    <AuthPanel
      title={t.auth.signInTitle}
      intro={t.auth.signInIntro}
      footer={
        <div className="flex flex-col gap-3">
          <Link href={`/${locale}/forgot-password`} className="font-medium text-blue-600 underline">
            {t.auth.forgotLink}
          </Link>
          <p>
            {t.auth.noAccount}{" "}
            <Link href={`/${locale}/register`} className="font-medium text-blue-600 underline">
              {t.auth.createAccountLink}
            </Link>
          </p>
        </div>
      }
    >
      <Suspense fallback={null}>
        <RedirectIfSignedIn locale={locale} />
      </Suspense>
      {/* useSearchParams (return path) needs a boundary; the fallback is the same form without it. */}
      <Suspense fallback={null}>
        <SignInForm
          locale={locale}
          labels={authLabels(t, t.auth.signInButton)}
          expired={t.portal.verify.expired}
        />
      </Suspense>
    </AuthPanel>
  );
}
