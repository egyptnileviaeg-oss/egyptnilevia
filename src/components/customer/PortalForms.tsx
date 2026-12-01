"use client";

import { useActionState, useState } from "react";
import {
  changePasswordAction,
  createTicketAction,
  replyTicketAction,
  requestDeletionAction,
  submitReviewAction,
  twoFactorAction,
  updateProfileAction,
  type PortalFormState,
  type TwoFactorState,
} from "@/app/[locale]/(site)/customer/actions";
import { describedBy, Field, FormAlert, inputClass, SubmitButton } from "@/components/public/forms/shared";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/en";

/** Client forms of the customer portal. All of them post to server actions and work without JavaScript. */
type P = Messages["portal"];
const idle: PortalFormState = { status: "idle" };
const panel = "border border-grey-200 bg-white p-6 sm:p-8";

function Hidden({ locale }: { locale: Locale }) {
  return <input type="hidden" name="locale" value={locale} />;
}

export function ProfileForm({
  locale,
  t,
  sending,
  initial,
  countries,
  languages,
}: {
  locale: Locale;
  t: P["profile"];
  sending: string;
  initial: { name: string; email: string; phone: string; country: string; preferredLocale: string };
  countries: { code: string; name: string }[];
  languages: { code: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(updateProfileAction, idle);
  const field = state.status === "error" ? state.field : undefined;
  const err = (f: string) => (field === f && state.status === "error" ? state.message : undefined);
  return (
    <form action={action} className={`${panel} space-y-5`} noValidate>
      <Hidden locale={locale} />
      {state.status === "success" && <FormAlert tone="success">{state.message}</FormAlert>}
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <Field id="p-name" label={t.name} error={err("name")}>
        <input
          id="p-name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={initial.name}
          aria-invalid={!!err("name")}
          aria-describedby={describedBy("p-name", err("name"))}
          className={inputClass}
        />
      </Field>
      <Field id="p-email" label={t.email} hint={t.emailNote}>
        <input
          id="p-email"
          value={initial.email}
          readOnly
          dir="ltr"
          aria-describedby="p-email-hint"
          className={`${inputClass} bg-grey-100 text-grey-700`}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="p-phone" label={t.phone} error={err("phone")}>
          <input
            id="p-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={40}
            dir="ltr"
            defaultValue={initial.phone}
            aria-invalid={!!err("phone")}
            aria-describedby={describedBy("p-phone", err("phone"))}
            className={inputClass}
          />
        </Field>
        <Field id="p-country" label={t.country} error={err("country")}>
          <select
            id="p-country"
            name="country"
            autoComplete="country"
            defaultValue={initial.country}
            aria-invalid={!!err("country")}
            className={inputClass}
          >
            <option value="">{t.chooseCountry}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="p-language" label={t.language}>
        <select
          id="p-language"
          name="preferredLocale"
          defaultValue={initial.preferredLocale}
          className={inputClass}
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code} lang={l.code}>
              {l.name}
            </option>
          ))}
        </select>
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium text-charcoal-900">{t.currency}</p>
        <p className="text-sm text-grey-700">{t.currencyNote}</p>
      </div>
      <SubmitButton pending={pending} label={t.save} pendingLabel={sending} />
    </form>
  );
}

export function DeletionForm({ locale, t, sending }: { locale: Locale; t: P["profile"]; sending: string }) {
  const [state, action, pending] = useActionState(requestDeletionAction, idle);
  if (state.status === "success") return <FormAlert tone="success">{state.message}</FormAlert>;
  return (
    <form action={action} className="mt-4 space-y-4">
      <Hidden locale={locale} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <label className="flex items-start gap-3 text-sm text-charcoal-900">
        <input
          type="checkbox"
          name="confirm"
          value="yes"
          required
          className="mt-0.5 size-4 accent-navy-900"
        />
        {t.deleteConfirm}
      </label>
      <SubmitButton
        pending={pending}
        label={t.deleteButton}
        pendingLabel={sending}
        className="bg-danger-600 hover:bg-danger-600/90"
      />
    </form>
  );
}

export function TicketForm({
  locale,
  t,
  sending,
  bookings,
  initialKind,
  initialBooking,
}: {
  locale: Locale;
  t: P["support"];
  sending: string;
  bookings: { reference: string; label: string; cancellable: boolean }[];
  initialKind: "GENERAL" | "BOOKING" | "CANCELLATION";
  initialBooking: string;
}) {
  const [state, action, pending] = useActionState(createTicketAction, idle);
  const [kind, setKind] = useState(initialKind);
  const needsBooking = kind !== "GENERAL";
  const choices = kind === "CANCELLATION" ? bookings.filter((b) => b.cancellable) : bookings;
  return (
    <form action={action} className={`${panel} space-y-5`} noValidate>
      <Hidden locale={locale} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <Field id="s-kind" label={t.kind}>
        <select
          id="s-kind"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
          className={inputClass}
        >
          <option value="GENERAL">{t.kinds.GENERAL}</option>
          {bookings.length > 0 && <option value="BOOKING">{t.kinds.BOOKING}</option>}
          {bookings.some((b) => b.cancellable) && (
            <option value="CANCELLATION">{t.kinds.CANCELLATION}</option>
          )}
        </select>
      </Field>
      {needsBooking ? (
        <Field id="s-booking" label={t.booking}>
          <select
            id="s-booking"
            name="bookingReference"
            required
            defaultValue={initialBooking}
            className={inputClass}
          >
            <option value="">{t.chooseBooking}</option>
            {choices.map((b) => (
              <option key={b.reference} value={b.reference}>
                {b.label}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <Field id="s-subject" label={t.subjectField}>
          <input
            id="s-subject"
            name="subject"
            required
            minLength={3}
            maxLength={200}
            className={inputClass}
          />
        </Field>
      )}
      {kind === "CANCELLATION" && (
        <p className="border-s-2 border-gold-500 ps-3 text-sm text-charcoal-900">{t.cancellationNote}</p>
      )}
      <Field id="s-body" label={t.message} hint={t.messageHint}>
        <textarea
          id="s-body"
          name="body"
          rows={7}
          required
          minLength={10}
          maxLength={5000}
          aria-describedby="s-body-hint"
          className={inputClass}
        />
      </Field>
      <SubmitButton pending={pending} label={t.send} pendingLabel={sending} />
    </form>
  );
}

export function ReplyForm({
  locale,
  t,
  sending,
  reference,
}: {
  locale: Locale;
  t: P["support"];
  sending: string;
  reference: string;
}) {
  const [state, action, pending] = useActionState(replyTicketAction, idle);
  return (
    <form action={action} key={state.status === "success" ? state.message : "form"} className="space-y-4">
      <Hidden locale={locale} />
      <input type="hidden" name="reference" value={reference} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <Field id="r-body" label={t.reply} hint={t.messageHint}>
        <textarea
          id="r-body"
          name="body"
          rows={5}
          required
          minLength={10}
          maxLength={5000}
          aria-describedby="r-body-hint"
          className={inputClass}
        />
      </Field>
      <SubmitButton pending={pending} label={t.sendReply} pendingLabel={sending} />
    </form>
  );
}

export function ReviewForm({
  locale,
  t,
  sending,
  booking,
  defaultName,
  defaultCountry,
  countries,
}: {
  locale: Locale;
  t: P["reviews"];
  sending: string;
  booking: { reference: string; title: string };
  defaultName: string;
  defaultCountry: string;
  countries: { code: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(submitReviewAction, idle);
  return (
    <form action={action} className={`${panel} space-y-5`} noValidate aria-labelledby="review-form-title">
      <h2 id="review-form-title" className="text-lg font-semibold text-navy-900">
        {t.formTitle.replace("{title}", booking.title)}
      </h2>
      <Hidden locale={locale} />
      <input type="hidden" name="bookingReference" value={booking.reference} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-charcoal-900">{t.rating}</legend>
        <div className="flex flex-wrap gap-2">
          {[5, 4, 3, 2, 1].map((n) => (
            <label
              key={n}
              className="flex cursor-pointer items-center gap-2 border border-grey-300 px-3 py-2 text-sm has-[:checked]:border-navy-900 has-[:checked]:bg-ivory-50"
            >
              <input type="radio" name="rating" value={n} required className="accent-navy-900" />
              {t.ratingValue.replace("{count}", String(n))}
            </label>
          ))}
        </div>
      </fieldset>
      <Field id="rv-title" label={t.reviewTitle}>
        <input id="rv-title" name="title" maxLength={200} className={inputClass} />
      </Field>
      <Field id="rv-body" label={t.body} hint={t.bodyHint}>
        <textarea
          id="rv-body"
          name="body"
          rows={6}
          required
          minLength={20}
          maxLength={4000}
          aria-describedby="rv-body-hint"
          className={inputClass}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="rv-name" label={t.displayName}>
          <input
            id="rv-name"
            name="displayName"
            required
            minLength={2}
            maxLength={120}
            defaultValue={defaultName}
            className={inputClass}
          />
        </Field>
        <Field id="rv-country" label={t.country}>
          <select id="rv-country" name="country" defaultValue={defaultCountry} className={inputClass}>
            <option value="">—</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <SubmitButton pending={pending} label={t.submit} pendingLabel={sending} />
    </form>
  );
}

export function PasswordForm({ locale, t, sending }: { locale: Locale; t: P["security"]; sending: string }) {
  const [state, action, pending] = useActionState(changePasswordAction, idle);
  return (
    <form
      action={action}
      key={state.status === "success" ? "done" : "form"}
      className="mt-5 space-y-5"
      noValidate
    >
      <Hidden locale={locale} />
      {state.status === "success" && <FormAlert tone="success">{state.message}</FormAlert>}
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="pw-current" label={t.current}>
          <input
            id="pw-current"
            name="current"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            className={inputClass}
          />
        </Field>
        <Field id="pw-next" label={t.next} hint={t.nextHint}>
          <input
            id="pw-next"
            name="next"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
            aria-describedby="pw-next-hint"
            className={inputClass}
          />
        </Field>
      </div>
      <SubmitButton pending={pending} label={t.changePassword} pendingLabel={sending} />
    </form>
  );
}

export function TwoFactorForm({
  locale,
  t,
  sending,
  enabled,
}: {
  locale: Locale;
  t: P["security"];
  sending: string;
  enabled: boolean;
}) {
  const [state, action, pending] = useActionState<TwoFactorState, FormData>(twoFactorAction, {
    status: "idle",
  });
  if (state.status === "done") return <FormAlert tone="success">{state.message}</FormAlert>;
  const setup = state.status === "setup" ? state : state.status === "error" ? state.setup : undefined;
  if (setup) {
    return (
      <div className="mt-5 space-y-5">
        {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
        <p className="text-sm text-grey-700">{t.scan}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL, not a site image */}
        <img src={setup.qrDataUrl} alt="" width={220} height={220} className="border border-grey-200" />
        <p className="text-sm">
          {t.key}:{" "}
          <code dir="ltr" className="bg-grey-100 px-1.5 py-0.5 font-mono text-sm break-all">
            {setup.secret}
          </code>
        </p>
        <div>
          <h3 className="font-semibold text-navy-900">{t.backupTitle}</h3>
          <p className="mt-1 text-sm text-grey-700">{t.backupBody}</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-5" dir="ltr">
            {setup.backupCodes.map((c) => (
              <li key={c} className="bg-grey-100 px-2 py-1 text-center">
                {c}
              </li>
            ))}
          </ul>
        </div>
        <form action={action} className="flex flex-wrap items-end gap-4">
          <Hidden locale={locale} />
          <input type="hidden" name="step" value="confirm" />
          <Field id="tf-code" label={t.code}>
            <input
              id="tf-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={10}
              dir="ltr"
              className={`${inputClass} w-40`}
            />
          </Field>
          <SubmitButton pending={pending} label={t.confirm} pendingLabel={sending} />
        </form>
      </div>
    );
  }
  return (
    <form action={action} className="mt-5 space-y-4" noValidate>
      <Hidden locale={locale} />
      <input type="hidden" name="step" value={enabled ? "disable" : "begin"} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <Field id="tf-password" label={t.passwordToContinue}>
        <input
          id="tf-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          className={`${inputClass} sm:max-w-sm`}
        />
      </Field>
      <SubmitButton pending={pending} label={enabled ? t.disable : t.enable} pendingLabel={sending} />
    </form>
  );
}
