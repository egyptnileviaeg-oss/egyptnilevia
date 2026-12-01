import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n/dictionary";
import { AuthPanel } from "../AuthPanel";
import { ForgotPasswordForm } from "../AuthForms";
import { authLabels, noindex } from "../labels";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.auth.forgotTitle, ...noindex };
}

export default async function ForgotPasswordPage() {
  const { locale, t } = await getMessages();
  return (
    <AuthPanel
      title={t.auth.forgotTitle}
      intro={t.auth.forgotIntro}
      footer={
        <Link href={`/${locale}/login`} className="font-medium text-blue-600 underline">
          {t.auth.backToSignIn}
        </Link>
      }
    >
      <ForgotPasswordForm locale={locale} labels={authLabels(t, t.auth.sendResetLink)} />
    </AuthPanel>
  );
}
