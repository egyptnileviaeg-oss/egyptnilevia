import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n/dictionary";
import { AuthPanel } from "../AuthPanel";
import { RedirectIfSignedIn } from "../RedirectIfSignedIn";
import { SignUpForm } from "../AuthForms";
import { authLabels, noindex } from "../labels";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.auth.signUpTitle, ...noindex };
}

export default async function RegisterPage() {
  const { locale, t } = await getMessages();
  return (
    <AuthPanel
      title={t.auth.signUpTitle}
      intro={t.auth.signUpIntro}
      footer={
        <p>
          {t.auth.haveAccount}{" "}
          <Link href={`/${locale}/login`} className="font-medium text-blue-600 underline">
            {t.auth.signInLink}
          </Link>
        </p>
      }
    >
      <Suspense fallback={null}>
        <RedirectIfSignedIn locale={locale} />
      </Suspense>
      <SignUpForm locale={locale} labels={authLabels(t, t.auth.signUpButton)} />
    </AuthPanel>
  );
}
