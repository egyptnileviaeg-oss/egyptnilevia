import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AnkhDivider, EgyptSkyline } from "@/components/public/EgyptDecor";
import { MediaFrame } from "@/components/public/Media";
import { getMessages } from "@/i18n/dictionary";
import { getPageHero } from "@/server/modules/public";
import { RedirectIfSignedIn } from "../RedirectIfSignedIn";
import { SignInForm } from "../AuthForms";
import { authLabels, noindex } from "../labels";

/** Reads the background photo chosen in the Homepage Builder before rendering. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.auth.signInTitle, ...noindex };
}

/** Customer sign-in: an ivory card with gold details over an Egyptian landscape photo. */
export default async function LoginPage() {
  const { locale, t } = await getMessages();
  const bg = await getPageHero("signIn");
  const link = "font-semibold text-[#0E6F73] underline-offset-4 hover:text-[#092D49] hover:underline focus-visible:underline";
  return (
    <section data-compact-footer className="relative isolate flex min-h-[calc(100svh-5rem)] items-center justify-center overflow-hidden bg-[#092D49] px-4 pt-24 pb-10 sm:pt-28 sm:pb-14">
      {bg ? (
        <MediaFrame image={bg} sizes="100vw" priority className="absolute! inset-0 -z-10" />
      ) : (
        <span aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(70rem_40rem_at_80%_0%,rgba(217,164,65,0.28),transparent_60%),radial-gradient(50rem_30rem_at_0%_100%,rgba(14,111,115,0.45),transparent_70%)]" />
      )}
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-[#092D49]/35 via-[#092D49]/20 to-[#092D49]/55" />
      <div className="relative w-full max-w-[440px] overflow-hidden rounded-[22px] border border-[#D9A441]/70 bg-[#FFFDF8] shadow-[0_40px_80px_-30px_rgba(5,20,35,0.75)]">
        <div className="px-6 pt-7 pb-24 sm:px-9 sm:pt-8">
          <Image src="/brand/v2/logo-full-color.png" alt="Egypt Nilevia" width={220} height={229} priority className="mx-auto h-auto w-28 sm:w-32" />
          <span aria-hidden className="mx-auto mt-4 block h-px w-2/3 bg-gradient-to-r from-transparent via-[#D9A441] to-transparent" />
          <h1 className="mt-4 text-center text-[clamp(1.6rem,4vw,2.1rem)] leading-tight font-semibold text-[#092D49]">{t.auth.signInTitle}</h1>
          <p className="mx-auto mt-2 max-w-sm text-center text-sm leading-relaxed text-[#172B40]/80">{t.auth.signInIntro}</p>
          <div className="mt-6">
            <Suspense fallback={null}>
              <RedirectIfSignedIn locale={locale} />
            </Suspense>
            <Suspense fallback={null}>
              <SignInForm
                locale={locale}
                labels={authLabels(t, t.auth.signInButton)}
                extras={{
                  signingIn: t.auth.signingIn,
                  emailPlaceholder: t.auth.emailPlaceholder,
                  passwordPlaceholder: t.auth.passwordPlaceholder,
                  showPassword: t.auth.showPassword,
                  hidePassword: t.auth.hidePassword,
                }}
                expired={t.portal.verify.expired}
              />
            </Suspense>
          </div>
          <AnkhDivider className="mt-6" />
          <div className="mt-4 flex flex-col items-center gap-2 text-center text-sm text-[#172B40]">
            <Link href={`/${locale}/forgot-password`} className={link}>
              {t.auth.forgotLink}
            </Link>
            <p>
              {t.auth.noAccount}{" "}
              <Link href={`/${locale}/register`} className={link}>
                {t.auth.createAccountLink}
              </Link>
            </p>
          </div>
        </div>
        <EgyptSkyline className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full" />
      </div>
    </section>
  );
}
