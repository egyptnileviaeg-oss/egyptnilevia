"use client";

import { useActionState } from "react";
import { newsletterAction, type PublicFormState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { ConsentBox, describedBy, FormAlert, Honeypot, inputClass, SubmitButton } from "./shared";

export type NewsletterLabels = {
  email: string;
  consent: string;
  subscribe: string;
  sending: string;
  sent: string;
  invalidEmail: string;
  consentRequired: string;
  tooManyRequests: string;
  generic: string;
  honeypot: string;
};

/** Double opt-in: the address is only subscribed after the confirmation link in the email is opened. */
export function NewsletterForm({ locale, labels }: { locale: Locale; labels: NewsletterLabels }) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(newsletterAction, { status: "idle" });
  if (state.status === "success") return <FormAlert tone="success">{labels.sent}</FormAlert>;
  const fields = state.status === "error" ? state.fields : undefined;
  return (
    <form action={action} className="relative space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <Honeypot label={labels.honeypot} />
      {state.status === "error" && !fields && <FormAlert tone="error">{state.message}</FormAlert>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="nl-email" className="sr-only">
          {labels.email}
        </label>
        <input
          id="nl-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder={labels.email}
          aria-invalid={!!fields?.email}
          aria-describedby={describedBy("nl-email", fields?.email)}
          className={inputClass}
        />
        <SubmitButton pending={pending} label={labels.subscribe} pendingLabel={labels.sending} className="shrink-0" />
      </div>
      {fields?.email && (
        <p id="nl-email-error" className="text-sm text-danger-600">
          {fields.email}
        </p>
      )}
      <ConsentBox id="nl-consent" label={labels.consent} error={fields?.consent} />
    </form>
  );
}
