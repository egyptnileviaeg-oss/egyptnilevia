"use client";

import { useActionState } from "react";
import { newsletterAction, type PublicFormState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { ArrowRight, Check } from "lucide-react";
import { describedBy, FormAlert, Honeypot } from "./shared";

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
  if (state.status === "success")
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-[#D9A441]/60 bg-white p-5 text-[#0B2F4A]">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0B2F4A] text-[#D9A441]">
          <Check aria-hidden className="size-4" />
        </span>
        <p className="leading-relaxed">{labels.sent}</p>
      </div>
    );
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
          maxLength={254}
          placeholder={labels.email}
          aria-invalid={!!fields?.email}
          aria-describedby={describedBy("nl-email", fields?.email)}
          className="h-14 w-full rounded-full border border-[#BFD3E6] bg-[#EEF4FB] px-6 text-[#0B2F4A] placeholder:text-[#64748B] outline-none transition focus:border-[#103B60] focus:bg-white focus:ring-4 focus:ring-[#D9A441]/25 aria-[invalid=true]:border-danger-600"
        />
        <button
          type="submit"
          disabled={pending}
          className="group inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-full border border-[#D9A441] bg-[#0B2F4A] px-8 font-semibold text-white shadow-[0_12px_26px_-14px_rgba(11,47,74,0.9)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#103B60] focus-visible:ring-4 focus-visible:ring-[#D9A441]/40 focus-visible:outline-none disabled:cursor-wait disabled:opacity-80 disabled:hover:translate-y-0"
        >
          {pending ? (
            <>
              <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#D9A441]/30 border-t-[#D9A441]" />
              {labels.sending}
            </>
          ) : (
            <>
              {labels.subscribe}
              <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
            </>
          )}
        </button>
      </div>
      {fields?.email && (
        <p id="nl-email-error" className="text-sm text-danger-600">
          {fields.email}
        </p>
      )}
      <div>
        <label htmlFor="nl-consent" className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-[#334155]">
          <input
            id="nl-consent"
            name="consent"
            type="checkbox"
            required
            aria-invalid={!!fields?.consent}
            aria-describedby={fields?.consent ? "nl-consent-error" : undefined}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-[#94A3B8] bg-white text-transparent transition peer-checked:border-[#0B2F4A] peer-checked:bg-[#0B2F4A] peer-checked:text-[#D9A441] peer-focus-visible:ring-4 peer-focus-visible:ring-[#D9A441]/40"
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
          {labels.consent}
        </label>
        {fields?.consent && (
          <p id="nl-consent-error" className="mt-1.5 text-sm text-danger-600">
            {fields.consent}
          </p>
        )}
      </div>
    </form>
  );
}
