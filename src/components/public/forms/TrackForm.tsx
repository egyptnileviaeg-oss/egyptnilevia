"use client";

import { useActionState } from "react";
import { trackAction, type TrackState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { Field, FormAlert, inputClass, SubmitButton } from "./shared";

export type TrackLabels = {
  reference: string;
  referenceHint: string;
  email: string;
  submit: string;
  sending: string;
  resultTitle: string;
  experience: string;
  travelDate: string;
  travellers: string;
  status: string;
  payment: string;
  total: string;
  paid: string;
  statuses: Record<string, string>;
  paymentStatuses: Record<string, string>;
  payNow: string;
};

export function TrackForm({ locale, labels }: { locale: Locale; labels: TrackLabels }) {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackAction, { status: "idle" });
  const money = (v: string, c: string) => new Intl.NumberFormat(locale, { style: "currency", currency: c }).format(Number(v));
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  return (
    <div className="space-y-10">
      <form action={action} className="space-y-5" noValidate>
        <input type="hidden" name="locale" value={locale} />
        {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
        <Field id="track-reference" label={labels.reference} hint={labels.referenceHint}>
          <input
            id="track-reference"
            name="reference"
            required
            maxLength={20}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            dir="ltr"
            aria-describedby="track-reference-hint"
            className={`${inputClass} uppercase`}
          />
        </Field>
        <Field id="track-email" label={labels.email}>
          <input id="track-email" name="email" type="email" required autoComplete="email" className={inputClass} />
        </Field>
        <SubmitButton pending={pending} label={labels.submit} pendingLabel={labels.sending} />
      </form>
      {state.status === "found" && (
        <section aria-labelledby="track-result" role="status" className="border border-grey-200 bg-ivory-50 p-6">
          <h2 id="track-result" className="font-display text-2xl text-navy-900">
            {labels.resultTitle.replace("{reference}", state.booking.reference)}
          </h2>
          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {state.booking.title && <Row label={labels.experience} value={state.booking.title} />}
            <Row label={labels.travelDate} value={date(state.booking.travelDate)} />
            <Row label={labels.travellers} value={String(state.booking.travellers)} />
            <Row label={labels.status} value={labels.statuses[state.booking.status] ?? state.booking.status} />
            <Row label={labels.payment} value={labels.paymentStatuses[state.booking.paymentStatus] ?? state.booking.paymentStatus} />
            <Row label={labels.total} value={money(state.booking.total, state.booking.currency)} />
            <Row label={labels.paid} value={money(state.booking.amountPaid, state.booking.currency)} />
          </dl>
          {state.booking.payKey && (
            <a
              href={`/${locale}/pay/${state.booking.reference}?k=${state.booking.payKey}`}
              className="mt-6 inline-flex h-12 items-center rounded-[2px] bg-navy-900 px-6 text-sm font-medium text-ivory-50 hover:bg-navy-700"
            >
              {labels.payNow}
            </a>
          )}
        </section>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-grey-500">{label}</dt>
      <dd className="mt-0.5 text-navy-900">{value}</dd>
    </div>
  );
}
