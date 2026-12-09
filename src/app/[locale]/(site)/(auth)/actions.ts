"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { loadMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { safeNextPath } from "@/lib/user-agent";
import {
  customerSignIn,
  customerSignUp,
  requestPasswordReset,
  resetPassword,
} from "@/server/modules/auth/customer-auth";
import { verifyMySecondFactor } from "@/server/modules/customer/security";
import { clientIp } from "@/server/modules/security/request";
import { verifyTurnstile } from "@/server/modules/security/turnstile";

export type AuthFormState =
  | { status: "idle" }
  | { status: "error"; message: string; email?: string; name?: string }
  | { status: "success"; message: string };

function localeFrom(form: FormData): Locale {
  const value = String(form.get("locale") ?? "");
  return isLocale(value) ? value : "en";
}

export async function signInAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const locale = localeFrom(form);
  const t = await loadMessages(locale);
  const email = String(form.get("email") ?? "");
  const h = await headers();
  if (!(await verifyTurnstile(form, clientIp(h)))) return { status: "error", message: t.auth.errors.captcha, email };
  const result = await customerSignIn({ email, password: form.get("password") }, locale, h);
  if (!result.ok) return { status: "error", message: t.auth.errors[result.error], email };
  const next = safeNextPath(String(form.get("next") ?? ""), `/${locale}/`, `/${locale}/customer`);
  if (result.twoFactor) redirect(`/${locale}/login/verify?next=${encodeURIComponent(next)}`);
  redirect(next);
}

export async function verifySignInAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const locale = localeFrom(form);
  const t = await loadMessages(locale);
  const method = form.get("method") === "backup" ? "backup" : "totp";
  const result = await verifyMySecondFactor(await headers(), { code: form.get("code"), method });
  if (!result.ok) {
    if (result.error === "expired") redirect(`/${locale}/login?expired=1`);
    return { status: "error", message: t.portal.security.errors[result.error] };
  }
  redirect(safeNextPath(String(form.get("next") ?? ""), `/${locale}/`, `/${locale}/customer`));
}

export async function signUpAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const locale = localeFrom(form);
  const t = await loadMessages(locale);
  const name = String(form.get("name") ?? "");
  const email = String(form.get("email") ?? "");
  const result = await customerSignUp(
    { name, email, password: form.get("password") },
    locale,
    await headers(),
  );
  if (!result.ok) return { status: "error", message: t.auth.errors[result.error], email, name };
  return { status: "success", message: interpolate(t.auth.checkEmailBody, { email: result.email ?? email }) };
}

export async function forgotPasswordAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const locale = localeFrom(form);
  const t = await loadMessages(locale);
  const email = String(form.get("email") ?? "");
  const result = await requestPasswordReset({ email }, `/${locale}/reset-password`, await headers());
  if (!result.ok) return { status: "error", message: t.auth.errors[result.error], email };
  return { status: "success", message: interpolate(t.auth.resetSentBody, { email: result.email }) };
}

export async function resetPasswordAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const locale = localeFrom(form);
  const t = await loadMessages(locale);
  const result = await resetPassword({ token: form.get("token"), password: form.get("password") });
  if (!result.ok) {
    const message = result.error === "generic" ? t.auth.resetInvalid : t.auth.errors[result.error];
    return { status: "error", message };
  }
  return { status: "success", message: t.auth.resetDone };
}
