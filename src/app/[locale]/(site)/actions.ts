"use server";

import { headers } from "next/headers";
import { isLocale, type Locale } from "@/i18n/config";
import { loadMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import {
  submitContact,
  submitOpenReview,
  submitTailorMade,
  submitCruise,
  submitTransfer,
  confirmNewsletter,
  subscribeNewsletter,
  unsubscribeNewsletter,
  trackBooking,
  type FieldErrors,
  type FormResult,
  type TrackedBooking,
} from "@/server/modules/public/forms";

export type PublicFormState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string; fields?: Record<string, string> };

function localeOf(form: FormData): Locale {
  const v = String(form.get("locale") ?? "");
  return isLocale(v) ? v : "en";
}

const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : undefined;
};

/** Maps validation issue codes to localized messages per field. */
function messagesFor(fields: FieldErrors | undefined, t: Messages): Record<string, string> | undefined {
  if (!fields) return undefined;
  return Object.fromEntries(
    Object.entries(fields).map(([field, code]) => {
      if (field === "consent") return [field, t.forms.consentRequired];
      if (field === "email") return [field, t.forms.invalidEmail];
      if (field === "arrivalDate" || field === "departureDate")
        return [field, code === "custom" ? t.forms.pastDate : t.forms.required];
      if (code === "too_small" && field === "message") return [field, t.forms.tooShort];
      if (code === "too_small" || code === "invalid_type") return [field, t.forms.required];
      return [field, t.forms.invalidValue];
    }),
  );
}

function toState(result: FormResult, t: Messages): PublicFormState {
  if (result.ok) return { status: "success" };
  if (result.error === "tooManyRequests") return { status: "error", message: t.forms.tooManyRequests };
  return { status: "error", message: t.forms.fixErrors, fields: messagesFor(result.fields, t) };
}

export async function contactAction(_: PublicFormState, form: FormData): Promise<PublicFormState> {
  const locale = localeOf(form);
  const t = await loadMessages(locale);
  const result = await submitContact(
    {
      name: str(form, "name"),
      email: str(form, "email"),
      phone: str(form, "phone"),
      preferredContact: str(form, "preferredContact") || undefined,
      subject: str(form, "subject"),
      message: str(form, "message"),
      productCode: str(form, "product"),
      consent: form.get("consent") === "on",
    },
    { locale, headers: await headers(), sourcePage: str(form, "sourcePage"), honeypot: str(form, "website") },
  );
  return toState(result, t);
}

export async function openReviewAction(_: PublicFormState, form: FormData): Promise<PublicFormState> {
  const locale = localeOf(form);
  const t = await loadMessages(locale);
  const result = await submitOpenReview(
    {
      name: str(form, "name"),
      email: str(form, "email"),
      productCode: str(form, "productCode"),
      // Left out when empty: "" would be read as 0 stars.
      rating: str(form, "rating") || undefined,
      message: str(form, "message"),
      consent: form.get("consent") === "on",
    },
    { locale, headers: await headers(), honeypot: str(form, "website") },
  );
  const state = toState(result, t);
  if (state.status === "error" && state.fields?.rating) state.fields.rating = t.forms.required;
  return state;
}

export async function tailorMadeAction(_: PublicFormState, form: FormData): Promise<PublicFormState> {
  const locale = localeOf(form);
  const t = await loadMessages(locale);
  const result = await submitTailorMade(
    {
      name: str(form, "name"),
      email: str(form, "email"),
      phone: str(form, "phone"),
      country: str(form, "country"),
      preferredContact: str(form, "preferredContact") || undefined,
      destinations: form.getAll("destinations").map(String),
      arrivalDate: str(form, "arrivalDate"),
      flexibleDates: form.get("flexibleDates") === "on",
      nights: str(form, "nights") || undefined,
      adults: str(form, "adults"),
      children: str(form, "children") || undefined,
      infants: str(form, "infants") || undefined,
      travellerStyle: str(form, "travellerStyle") || undefined,
      interests: form.getAll("interests").map(String),
      comfort: str(form, "comfort") || undefined,
      pace: str(form, "pace") || undefined,
      budget: str(form, "budget") || undefined,
      occasion: str(form, "occasion"),
      accessibility: str(form, "accessibility"),
      notes: str(form, "notes"),
      consent: form.get("consent") === "on",
    },
    {
      locale,
      headers: await headers(),
      sourcePage: `/${locale}/tailor-made-tours`,
      honeypot: str(form, "website"),
    },
  );
  return toState(result, t);
}

export async function newsletterAction(_: PublicFormState, form: FormData): Promise<PublicFormState> {
  const locale = localeOf(form);
  const t = await loadMessages(locale);
  const result = await subscribeNewsletter(
    { email: str(form, "email"), consent: form.get("consent") === "on", honeypot: str(form, "website") },
    locale,
    await headers(),
  );
  return toState(result, t);
}

export type TrackState =
  { status: "idle" } | { status: "found"; booking: TrackedBooking } | { status: "error"; message: string };

export async function trackAction(_: TrackState, form: FormData): Promise<TrackState> {
  const locale = localeOf(form);
  const t = await loadMessages(locale);
  const result = await trackBooking(
    { reference: str(form, "reference"), email: str(form, "email") },
    await headers(),
  );
  if (!result.ok) {
    return {
      status: "error",
      message: result.error === "tooManyRequests" ? t.forms.tooManyRequests : t.track.notFound,
    };
  }
  if (!result.booking) return { status: "error", message: t.track.notFound };
  return { status: "found", booking: result.booking };
}

export type NewsletterTokenState = { status: "idle" } | { status: "done" } | { status: "invalid" };

/**
 * Confirming and unsubscribing happen on a button press, not on opening the link, so that mail
 * scanners that prefetch links cannot subscribe or unsubscribe anyone.
 */
export async function newsletterTokenAction(
  _: NewsletterTokenState,
  form: FormData,
): Promise<NewsletterTokenState> {
  const token = str(form, "token") ?? "";
  const ok =
    form.get("mode") === "unsubscribe" ? await unsubscribeNewsletter(token) : await confirmNewsletter(token);
  return { status: ok ? "done" : "invalid" };
}

export async function cruiseAction(_: PublicFormState, form: FormData): Promise<PublicFormState> {
  const locale = localeOf(form);
  const t = await loadMessages(locale);
  const keys = [
    "name",
    "email",
    "phone",
    "preferredContact",
    "kind",
    "cruise",
    "code",
    "category",
    "cabin",
    "startDate",
    "adults",
    "children",
    "childAges",
    "nationality",
    "notes",
  ];
  const raw: Record<string, unknown> = Object.fromEntries(keys.map((k) => [k, str(form, k) || undefined]));
  raw.consent = form.get("consent") === "on";
  raw.flexible = form.get("flexible") === "on";
  const result = await submitCruise(raw, {
    locale,
    headers: await headers(),
    sourcePage: str(form, "sourcePage"),
    honeypot: str(form, "website"),
  });
  return toState(result, t);
}

export async function transferAction(_: PublicFormState, form: FormData): Promise<PublicFormState> {
  const locale = localeOf(form);
  const t = await loadMessages(locale);
  const keys = [
    "name",
    "email",
    "phone",
    "preferredContact",
    "transferType",
    "mode",
    "vehicle",
    "pickup",
    "dropoff",
    "arrivalDate",
    "arrivalTime",
    "departureDate",
    "flight",
    "adults",
    "children",
    "luggage",
    "notes",
  ];
  const raw: Record<string, unknown> = Object.fromEntries(keys.map((k) => [k, str(form, k) || undefined]));
  raw.consent = form.get("consent") === "on";
  const result = await submitTransfer(raw, {
    locale,
    headers: await headers(),
    sourcePage: str(form, "sourcePage"),
    honeypot: str(form, "website"),
  });
  return toState(result, t);
}
