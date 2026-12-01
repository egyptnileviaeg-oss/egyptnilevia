"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { loadMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { getSession } from "@/server/modules/auth/session";
import {
  beginMyTwoFactor,
  changeMyPassword,
  createTicket,
  disableMyTwoFactor,
  markAllRead,
  markRead,
  replyToMyTicket,
  submitReview,
  updateMyProfile,
  verifyMySecondFactor,
} from "@/server/modules/customer";

/**
 * Customer portal actions. Each one reads the session itself: a form posted without a signed-in
 * customer session changes nothing.
 */
export type PortalFormState =
  | { status: "idle" }
  | { status: "error"; message: string; field?: string }
  | { status: "success"; message: string };

function localeOf(form: FormData): Locale {
  const v = String(form.get("locale") ?? "");
  return isLocale(v) ? v : "en";
}

async function customerOr(locale: Locale) {
  const s = await getSession();
  if (!s || s.user.kind !== "CUSTOMER") redirect(`/${locale}/login`);
  return s.user;
}

export async function updateProfileAction(_: PortalFormState, form: FormData): Promise<PortalFormState> {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  const t = (await loadMessages(locale)).portal.profile;
  const result = await updateMyProfile(user.id, {
    name: form.get("name"),
    phone: String(form.get("phone") ?? ""),
    country: String(form.get("country") ?? ""),
    preferredLocale: form.get("preferredLocale"),
  });
  if (!result.ok) return { status: "error", message: t.errors[result.field], field: result.field };
  revalidatePath(`/${locale}/customer`, "layout");
  // A new language takes the visitor to the same page in that language.
  if (result.locale !== locale) redirect(`/${result.locale}/customer/profile?saved=1`);
  return { status: "success", message: t.saved };
}

export async function createTicketAction(_: PortalFormState, form: FormData): Promise<PortalFormState> {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  const t = (await loadMessages(locale)).portal.support;
  const bookingReference = String(form.get("bookingReference") ?? "").trim();
  const subject = String(form.get("subject") ?? "").trim();
  const result = await createTicket(
    user,
    locale,
    {
      kind: form.get("kind"),
      subject: subject || undefined,
      body: form.get("body"),
      bookingReference: bookingReference || undefined,
    },
    (kind, ref) => (kind === "GENERAL" ? "" : interpolate(t.subjects[kind], { reference: ref ?? "" })),
  );
  if (!result.ok) return { status: "error", message: t.errors[result.error] };
  revalidatePath(`/${locale}/customer`, "layout");
  redirect(`/${locale}/customer/support/${result.reference}?sent=1`);
}

export async function replyTicketAction(_: PortalFormState, form: FormData): Promise<PortalFormState> {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  const t = (await loadMessages(locale)).portal.support;
  const reference = String(form.get("reference") ?? "");
  const result = await replyToMyTicket(user.id, reference, form.get("body"));
  if (!result.ok) return { status: "error", message: t.errors[result.error] };
  revalidatePath(`/${locale}/customer/support/${reference}`);
  // A fresh value each time, so the form can clear itself after every reply.
  return { status: "success", message: String(Date.now()) };
}

export async function requestDeletionAction(_: PortalFormState, form: FormData): Promise<PortalFormState> {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  const t = await loadMessages(locale);
  if (form.get("confirm") !== "yes") return { status: "error", message: t.portal.support.errors.invalid };
  const result = await createTicket(
    user,
    locale,
    { kind: "DELETION", body: t.portal.profile.deleteMessage },
    () => t.portal.support.subjects.DELETION,
  );
  if (!result.ok) return { status: "error", message: t.portal.support.errors[result.error] };
  revalidatePath(`/${locale}/customer/profile`);
  return {
    status: "success",
    message: interpolate(t.portal.profile.deleteSent, { reference: result.reference }),
  };
}

export async function submitReviewAction(_: PortalFormState, form: FormData): Promise<PortalFormState> {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  const t = (await loadMessages(locale)).portal.reviews;
  const result = await submitReview(user.id, locale, {
    bookingReference: form.get("bookingReference"),
    rating: form.get("rating"),
    title: String(form.get("title") ?? ""),
    body: form.get("body"),
    displayName: form.get("displayName"),
    country: String(form.get("country") ?? ""),
  });
  if (!result.ok) return { status: "error", message: t.errors[result.error], field: result.field };
  revalidatePath(`/${locale}/customer`, "layout");
  redirect(`/${locale}/customer/reviews?sent=1`);
}

export async function markNotificationAction(form: FormData) {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  const id = String(form.get("id") ?? "");
  await markRead(user.id, id);
  const link = String(form.get("link") ?? "");
  revalidatePath(`/${locale}/customer`, "layout");
  // Links are stored as account paths without a language; anything else goes to the list.
  redirect(
    /^\/customer\/[a-z/A-Z0-9-]*$/.test(link) ? `/${locale}${link}` : `/${locale}/customer/notifications`,
  );
}

export async function markAllNotificationsAction(form: FormData) {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  await markAllRead(user.id);
  revalidatePath(`/${locale}/customer`, "layout");
}

export async function changePasswordAction(_: PortalFormState, form: FormData): Promise<PortalFormState> {
  const locale = localeOf(form);
  const user = await customerOr(locale);
  const t = (await loadMessages(locale)).portal.security;
  const result = await changeMyPassword(await headers(), user.id, {
    current: form.get("current"),
    next: form.get("next"),
  });
  if (!result.ok) return { status: "error", message: t.errors[result.error] };
  return { status: "success", message: t.passwordChanged };
}

export type TwoFactorState =
  | { status: "idle" }
  | { status: "error"; message: string; setup?: { qrDataUrl: string; secret: string; backupCodes: string[] } }
  | { status: "setup"; qrDataUrl: string; secret: string; backupCodes: string[] }
  | { status: "done"; message: string };

export async function twoFactorAction(state: TwoFactorState, form: FormData): Promise<TwoFactorState> {
  const locale = localeOf(form);
  await customerOr(locale);
  const t = (await loadMessages(locale)).portal.security;
  const h = await headers();
  const step = String(form.get("step") ?? "");
  if (step === "begin") {
    const r = await beginMyTwoFactor(h, { password: form.get("password") });
    if (!r.ok) return { status: "error", message: t.errors[r.error] };
    return { status: "setup", qrDataUrl: r.qrDataUrl, secret: r.secret, backupCodes: r.backupCodes };
  }
  if (step === "confirm") {
    const setup = state.status === "setup" ? state : state.status === "error" ? state.setup : undefined;
    const r = await verifyMySecondFactor(h, { code: form.get("code") });
    if (!r.ok) return { status: "error", message: t.errors[r.error], setup };
    revalidatePath(`/${locale}/customer/settings`);
    return { status: "done", message: t.enabled };
  }
  if (step === "disable") {
    const r = await disableMyTwoFactor(h, { password: form.get("password") });
    if (!r.ok) return { status: "error", message: t.errors[r.error] };
    revalidatePath(`/${locale}/customer/settings`);
    return { status: "done", message: t.disabled };
  }
  return { status: "error", message: t.errors.generic };
}
