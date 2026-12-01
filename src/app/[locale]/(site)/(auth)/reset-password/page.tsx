import type { Metadata } from "next";
import { Suspense } from "react";
import { getMessages } from "@/i18n/dictionary";
import { AuthPanel } from "../AuthPanel";
import { ResetPasswordForm } from "../AuthForms";
import { authLabels, noindex } from "../labels";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.auth.resetTitle, ...noindex };
}

export default async function ResetPasswordPage() {
  const { locale, t } = await getMessages();
  return (
    <AuthPanel title={t.auth.resetTitle} intro={t.auth.resetIntro}>
      <Suspense fallback={null}>
        <ResetPasswordForm locale={locale} labels={authLabels(t, t.auth.resetButton)} />
      </Suspense>
    </AuthPanel>
  );
}
