"use client";

import { Star } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { openReviewAction, type PublicFormState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { ConsentBox, describedBy, Field, FormAlert, Honeypot, inputClass, SubmitButton } from "./shared";

export type OpenReviewLabels = {
  name: string;
  email: string;
  emailHint: string;
  trip: string;
  choose: string;
  rating: string;
  ratingValue: string;
  message: string;
  messageHint: string;
  consent: string;
  send: string;
  sending: string;
  sent: string;
  honeypot: string;
};

/** Open review form (D-081): anyone may write one; staff approve it before it is published. */
export function OpenReviewForm({
  locale,
  labels,
  trips,
}: {
  locale: Locale;
  labels: OpenReviewLabels;
  trips: { code: string; title: string }[];
}) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(openReviewAction, { status: "idle" });
  const [rating, setRating] = useState(0);
  if (state.status === "success") return <FormAlert tone="success">{labels.sent}</FormAlert>;
  const f = state.status === "error" ? state.fields : undefined;
  return (
    <form
      action={action}
      // React empties a form after its action. Sending it here keeps what the visitor wrote when something is missing.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="relative space-y-5"
      noValidate
    >
      <input type="hidden" name="locale" value={locale} />
      <Honeypot label={labels.honeypot} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="r-name" label={labels.name} error={f?.name}>
          <input id="r-name" name="name" autoComplete="name" required minLength={2} maxLength={120} aria-invalid={!!f?.name} aria-describedby={describedBy("r-name", f?.name)} className={inputClass} />
        </Field>
        <Field id="r-email" label={labels.email} hint={labels.emailHint} error={f?.email}>
          <input id="r-email" name="email" type="email" autoComplete="email" required maxLength={254} aria-invalid={!!f?.email} aria-describedby={describedBy("r-email", f?.email, labels.emailHint)} className={inputClass} />
        </Field>
      </div>
      <Field id="r-trip" label={labels.trip} error={f?.productCode}>
        <select id="r-trip" name="productCode" required aria-invalid={!!f?.productCode} aria-describedby={describedBy("r-trip", f?.productCode)} className={inputClass}>
          <option value="">{labels.choose}</option>
          {trips.map((p) => (
            <option key={p.code} value={p.code}>
              {p.title}
            </option>
          ))}
        </select>
      </Field>
      <fieldset aria-describedby={f?.rating ? "r-rating-error" : undefined}>
        <legend className="mb-1.5 text-sm font-medium text-charcoal-900">{labels.rating}</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="cursor-pointer rounded-[2px] p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-500"
            >
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
                required
                className="sr-only"
              />
              <span className="sr-only">{labels.ratingValue.replace("{count}", String(n))}</span>
              <Star aria-hidden className={`size-8 ${n <= rating ? "fill-gold-500 text-gold-500" : "text-grey-300"}`} />
            </label>
          ))}
        </div>
        {f?.rating && (
          <p id="r-rating-error" className="mt-1.5 text-sm text-danger-600">
            {f.rating}
          </p>
        )}
      </fieldset>
      <Field id="r-message" label={labels.message} hint={labels.messageHint} error={f?.message}>
        <textarea id="r-message" name="message" rows={6} required minLength={20} maxLength={4000} aria-invalid={!!f?.message} aria-describedby={describedBy("r-message", f?.message, labels.messageHint)} className={inputClass} />
      </Field>
      <ConsentBox id="r-consent" label={labels.consent} error={f?.consent} />
      <SubmitButton pending={pending} label={labels.send} pendingLabel={labels.sending} />
    </form>
  );
}
