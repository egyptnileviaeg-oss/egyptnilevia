import type { Messages } from "@/i18n/messages/en";
import type { AuthLabels } from "./AuthForms";

export function authLabels(t: Messages, submit: string): AuthLabels {
  return {
    email: t.auth.email,
    password: t.auth.password,
    newPassword: t.auth.newPassword,
    fullName: t.auth.fullName,
    passwordHint: t.auth.passwordHint,
    submit,
    submitting: t.auth.submitting,
    privacyNote: t.auth.privacyNote,
    backToSignIn: t.auth.backToSignIn,
    requestNewLink: t.auth.requestNewLink,
    resetInvalid: t.auth.resetInvalid,
    checkEmailTitle: t.auth.checkEmailTitle,
  };
}

export const noindex = { robots: { index: false, follow: false } } as const;
