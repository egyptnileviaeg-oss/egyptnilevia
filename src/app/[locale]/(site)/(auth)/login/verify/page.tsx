import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getMessages } from "@/i18n/dictionary";
import { AuthPanel } from "../../AuthPanel";
import { VerifySignInForm } from "../../AuthForms";
import { noindex } from "../../labels";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.verify.title, ...noindex };
}

/**
 * Reached only after a correct password on an account with two-step sign-in. The pending sign-in is
 * held in a short-lived cookie set by the auth library; without it the action sends the visitor back
 * to sign in.
 */
export default async function VerifySignInPage() {
  const { locale, t } = await getMessages();
  const v = t.portal.verify;
  return (
    <AuthPanel
      title={v.title}
      intro={v.intro}
      footer={
        <Link href={`/${locale}/login`} className="font-medium text-blue-600 underline">
          {t.auth.backToSignIn}
        </Link>
      }
    >
      <Suspense fallback={null}>
        <VerifySignInForm
          locale={locale}
          labels={{
            code: v.code,
            backupCode: v.backupCode,
            useBackup: v.useBackup,
            useApp: v.useApp,
            submit: v.submit,
            submitting: t.auth.submitting,
          }}
        />
      </Suspense>
    </AuthPanel>
  );
}
