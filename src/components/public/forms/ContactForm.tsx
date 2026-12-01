"use client";

import { useActionState } from "react";
import { contactAction, type PublicFormState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { ConsentBox, describedBy, Field, FormAlert, Honeypot, inputClass, SubmitButton } from "./shared";

export type ContactLabels = {
  name: string;
  email: string;
  phone: string;
  preferredContact: string;
  byEmail: string;
  byPhone: string;
  byWhatsapp: string;
  subject: string;
  message: string;
  consent: string;
  send: string;
  sending: string;
  sentTitle: string;
  sentBody: string;
  optional: string;
  honeypot: string;
};

export function ContactForm({
  locale,
  labels,
  productCode,
  productTitle,
}: {
  locale: Locale;
  labels: ContactLabels;
  productCode?: string;
  productTitle?: string;
}) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(contactAction, { status: "idle" });
  if (state.status === "success") {
    return (
      <FormAlert tone="success">
        <p className="font-semibold">{labels.sentTitle}</p>
        <p className="mt-1">{labels.sentBody}</p>
      </FormAlert>
    );
  }
  const f = state.status === "error" ? state.fields : undefined;
  return (
    <form action={action} className="relative space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="sourcePage" value={`/${locale}/contact`} />
      {productCode && <input type="hidden" name="product" value={productCode} />}
      <Honeypot label={labels.honeypot} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      {productTitle && <p className="border-s-2 border-gold-500 ps-3 text-sm text-charcoal-900">{productTitle}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-name" label={labels.name} error={f?.name}>
          <input id="c-name" name="name" autoComplete="name" required minLength={2} maxLength={120} aria-invalid={!!f?.name} aria-describedby={describedBy("c-name", f?.name)} className={inputClass} />
        </Field>
        <Field id="c-email" label={labels.email} error={f?.email}>
          <input id="c-email" name="email" type="email" autoComplete="email" required maxLength={254} aria-invalid={!!f?.email} aria-describedby={describedBy("c-email", f?.email)} className={inputClass} />
        </Field>
        <Field id="c-phone" label={labels.phone} optional={labels.optional} error={f?.phone}>
          <input id="c-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} dir="ltr" aria-invalid={!!f?.phone} aria-describedby={describedBy("c-phone", f?.phone)} className={inputClass} />
        </Field>
        <Field id="c-pref" label={labels.preferredContact}>
          <select id="c-pref" name="preferredContact" defaultValue="email" className={inputClass}>
            <option value="email">{labels.byEmail}</option>
            <option value="phone">{labels.byPhone}</option>
            <option value="whatsapp">{labels.byWhatsapp}</option>
          </select>
        </Field>
      </div>
      <Field id="c-subject" label={labels.subject} optional={labels.optional} error={f?.subject}>
        <input id="c-subject" name="subject" maxLength={200} defaultValue={productTitle} className={inputClass} />
      </Field>
      <Field id="c-message" label={labels.message} error={f?.message}>
        <textarea id="c-message" name="message" rows={6} required minLength={10} maxLength={5000} aria-invalid={!!f?.message} aria-describedby={describedBy("c-message", f?.message)} className={inputClass} />
      </Field>
      <ConsentBox id="c-consent" label={labels.consent} error={f?.consent} />
      <SubmitButton pending={pending} label={labels.send} pendingLabel={labels.sending} />
    </form>
  );
}
