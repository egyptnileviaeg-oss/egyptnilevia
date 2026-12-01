"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { tailorMadeAction, type PublicFormState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { ConsentBox, describedBy, Field, FormAlert, Honeypot, inputClass, SubmitButton } from "./shared";

type Option = { value: string; label: string };
export type TailorMadeLabels = {
  stepsLabel: string;
  /** "Step {current} of {total}" */
  stepCount: string;
  steps: [string, string, string, string, string];
  name: string;
  email: string;
  phone: string;
  country: string;
  chooseCountry: string;
  preferredContact: string;
  contactOptions: Option[];
  destinationsLabel: string;
  arrivalDate: string;
  flexibleDates: string;
  nights: string;
  adults: string;
  children: string;
  infants: string;
  travellerStyle: string;
  styles: Option[];
  interests: string;
  comfort: string;
  comforts: Option[];
  pace: string;
  paces: Option[];
  budget: string;
  budgets: Option[];
  occasion: string;
  occasionHint: string;
  accessibility: string;
  notes: string;
  consent: string;
  back: string;
  next: string;
  submit: string;
  sending: string;
  sentTitle: string;
  sentBody: string;
  optional: string;
  fixErrors: string;
  honeypot: string;
};

const STORAGE_KEY = "nlv-tailor-made";
const FIELD_STEP: Record<string, number> = {
  name: 0, email: 0, phone: 0, country: 0, preferredContact: 0,
  destinations: 1, arrivalDate: 1, flexibleDates: 1, nights: 1,
  adults: 2, children: 2, infants: 2, travellerStyle: 2,
  interests: 3, comfort: 3, pace: 3,
  budget: 4, occasion: 4, accessibility: 4, notes: 4, consent: 4,
};

/**
 * Five-step tailor-made enquiry (FEATURES.md §1.1). One form holds all steps; each "Continue" checks the
 * current step with the browser's validation, the server validates everything again. Progress is kept
 * in session storage so a reload does not lose answers. Submitting creates an enquiry, never a booking.
 */
export function TailorMadeForm({
  locale,
  labels,
  destinations,
  interests,
  countries,
}: {
  locale: Locale;
  labels: TailorMadeLabels;
  destinations: Option[];
  interests: Option[];
  countries: { code: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(tailorMadeAction, { status: "idle" });
  const [step, setStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const f = state.status === "error" ? state.fields : undefined;

  // Restore saved answers once, then save on every change.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, string | string[]>;
      for (const [name, value] of Object.entries(saved)) {
        for (const el of Array.from(form.elements.namedItem(name) instanceof RadioNodeList ? (form.elements.namedItem(name) as RadioNodeList) : [form.elements.namedItem(name)])) {
          if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) continue;
          if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
            el.checked = Array.isArray(value) ? value.includes(el.value) : value === el.value || (value === "on" && el.value === "on");
          } else if (typeof value === "string") el.value = value;
        }
      }
    } catch {
      /* storage unavailable: start empty */
    }
  }, []);

  // After a server-side validation error, open the first step with a problem (state adjusted while rendering).
  const [shownErrors, setShownErrors] = useState(f);
  if (f !== shownErrors) {
    setShownErrors(f);
    if (f) setStep(Math.min(...Object.keys(f).map((k) => FIELD_STEP[k] ?? 4)));
  }

  useEffect(() => {
    if (state.status === "success") {
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    }
  }, [state.status]);

  function save() {
    const form = formRef.current;
    if (!form) return;
    const data: Record<string, string | string[]> = {};
    for (const [k, v] of new FormData(form).entries()) {
      if (k === "locale" || k === "website" || k === "consent" || typeof v !== "string") continue;
      if (k === "destinations" || k === "interests") data[k] = [...((data[k] as string[]) ?? []), v];
      else data[k] = v;
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }

  function go(to: number) {
    if (to > step) {
      const fieldset = formRef.current?.querySelector<HTMLFieldSetElement>(`fieldset[data-step="${step}"]`);
      const invalid = fieldset && Array.from(fieldset.querySelectorAll<HTMLInputElement>("input,select,textarea")).find((el) => !el.checkValidity());
      if (invalid) {
        invalid.reportValidity();
        return;
      }
    }
    setStep(to);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  if (state.status === "success") {
    return (
      <FormAlert tone="success">
        <p className="font-semibold">{labels.sentTitle}</p>
        <p className="mt-1">{labels.sentBody}</p>
      </FormAlert>
    );
  }

  const last = labels.steps.length - 1;
  const checkboxGrid = (name: string, options: Option[]) => (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((o) => (
        <label key={o.value} className="flex items-center gap-3 border border-grey-200 px-4 py-3 text-sm has-[:checked]:border-navy-900 has-[:checked]:bg-ivory-50">
          <input type="checkbox" name={name} value={o.value} className="size-4 accent-navy-900" />
          {o.label}
        </label>
      ))}
    </div>
  );
  const radios = (name: string, legend: string, options: Option[]) => (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-charcoal-900">
        {legend} <span className="font-normal text-grey-500">({labels.optional})</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 border border-grey-200 px-4 py-2.5 text-sm has-[:checked]:border-navy-900 has-[:checked]:bg-ivory-50">
            <input type="radio" name={name} value={o.value} className="size-4 accent-navy-900" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form ref={formRef} action={action} onChange={save} className="relative" noValidate={false}>
      <input type="hidden" name="locale" value={locale} />
      <Honeypot label={labels.honeypot} />

      <nav aria-label={labels.stepsLabel}>
        <ol className="mb-8 grid grid-cols-5 gap-2">
          {labels.steps.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className="text-center sm:text-start">
              <span className={cn("block h-1 rounded-full", i <= step ? "bg-navy-900" : "bg-grey-200")} />
              <span className={cn("mt-2 hidden text-xs sm:block", i === step ? "font-semibold text-navy-900" : "text-grey-500")}>{s}</span>
            </li>
          ))}
        </ol>
      </nav>
      <p className="text-sm text-grey-500">{labels.stepCount.replace("{current}", String(step + 1)).replace("{total}", String(labels.steps.length))}</p>
      <h2 ref={headingRef} tabIndex={-1} className="mt-1 mb-6 font-display text-3xl text-navy-900 outline-none">
        {labels.steps[step]}
      </h2>
      {state.status === "error" && <div className="mb-6"><FormAlert tone="error">{state.message}</FormAlert></div>}

      <fieldset data-step="0" hidden={step !== 0} className="grid gap-5 sm:grid-cols-2">
        <legend className="sr-only">{labels.steps[0]}</legend>
        <Field id="tm-name" label={labels.name} error={f?.name}>
          <input id="tm-name" name="name" autoComplete="name" required minLength={2} maxLength={120} aria-invalid={!!f?.name} aria-describedby={describedBy("tm-name", f?.name)} className={inputClass} />
        </Field>
        <Field id="tm-email" label={labels.email} error={f?.email}>
          <input id="tm-email" name="email" type="email" autoComplete="email" required maxLength={254} aria-invalid={!!f?.email} aria-describedby={describedBy("tm-email", f?.email)} className={inputClass} />
        </Field>
        <Field id="tm-phone" label={labels.phone} optional={labels.optional}>
          <input id="tm-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} dir="ltr" className={inputClass} />
        </Field>
        <Field id="tm-country" label={labels.country} optional={labels.optional}>
          <select id="tm-country" name="country" defaultValue="" autoComplete="country" className={inputClass}>
            <option value="">{labels.chooseCountry}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field id="tm-pref" label={labels.preferredContact}>
          <select id="tm-pref" name="preferredContact" defaultValue="email" className={inputClass}>
            {labels.contactOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
      </fieldset>

      <fieldset data-step="1" hidden={step !== 1} className="space-y-6">
        <legend className="sr-only">{labels.steps[1]}</legend>
        {destinations.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-charcoal-900">{labels.destinationsLabel}</legend>
            {checkboxGrid("destinations", destinations)}
          </fieldset>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="tm-arrival" label={labels.arrivalDate} optional={labels.optional} error={f?.arrivalDate}>
            <input id="tm-arrival" name="arrivalDate" type="date" min={new Date().toISOString().slice(0, 10)} aria-invalid={!!f?.arrivalDate} aria-describedby={describedBy("tm-arrival", f?.arrivalDate)} className={inputClass} />
          </Field>
          <Field id="tm-nights" label={labels.nights} optional={labels.optional} error={f?.nights}>
            <input id="tm-nights" name="nights" type="number" inputMode="numeric" min={1} max={60} className={inputClass} />
          </Field>
        </div>
        <label className="flex items-center gap-3 text-sm text-charcoal-900">
          <input type="checkbox" name="flexibleDates" className="size-4 accent-navy-900" />
          {labels.flexibleDates}
        </label>
      </fieldset>

      <fieldset data-step="2" hidden={step !== 2} className="space-y-6">
        <legend className="sr-only">{labels.steps[2]}</legend>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field id="tm-adults" label={labels.adults} error={f?.adults}>
            <input id="tm-adults" name="adults" type="number" inputMode="numeric" min={1} max={50} defaultValue={2} required aria-invalid={!!f?.adults} aria-describedby={describedBy("tm-adults", f?.adults)} className={inputClass} />
          </Field>
          <Field id="tm-children" label={labels.children}>
            <input id="tm-children" name="children" type="number" inputMode="numeric" min={0} max={30} defaultValue={0} className={inputClass} />
          </Field>
          <Field id="tm-infants" label={labels.infants}>
            <input id="tm-infants" name="infants" type="number" inputMode="numeric" min={0} max={20} defaultValue={0} className={inputClass} />
          </Field>
        </div>
        {radios("travellerStyle", labels.travellerStyle, labels.styles)}
      </fieldset>

      <fieldset data-step="3" hidden={step !== 3} className="space-y-6">
        <legend className="sr-only">{labels.steps[3]}</legend>
        {interests.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-charcoal-900">{labels.interests}</legend>
            {checkboxGrid("interests", interests)}
          </fieldset>
        )}
        {radios("comfort", labels.comfort, labels.comforts)}
        {radios("pace", labels.pace, labels.paces)}
      </fieldset>

      <fieldset data-step="4" hidden={step !== 4} className="space-y-5">
        <legend className="sr-only">{labels.steps[4]}</legend>
        <Field id="tm-budget" label={labels.budget} optional={labels.optional}>
          <select id="tm-budget" name="budget" defaultValue="" className={inputClass}>
            <option value="" />
            {labels.budgets.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field id="tm-occasion" label={labels.occasion} optional={labels.optional} hint={labels.occasionHint}>
          <input id="tm-occasion" name="occasion" maxLength={200} aria-describedby="tm-occasion-hint" className={inputClass} />
        </Field>
        <Field id="tm-access" label={labels.accessibility} optional={labels.optional}>
          <textarea id="tm-access" name="accessibility" rows={3} maxLength={2000} className={inputClass} />
        </Field>
        <Field id="tm-notes" label={labels.notes} optional={labels.optional}>
          <textarea id="tm-notes" name="notes" rows={5} maxLength={5000} className={inputClass} />
        </Field>
        <ConsentBox id="tm-consent" label={labels.consent} error={f?.consent} />
      </fieldset>

      <div className="mt-8 flex items-center justify-between gap-4 border-t border-grey-200 pt-6">
        {step > 0 ? (
          <button type="button" onClick={() => go(step - 1)} className="text-sm font-medium text-navy-900 underline underline-offset-4">
            {labels.back}
          </button>
        ) : (
          <span />
        )}
        {step < last ? (
          <button type="button" onClick={() => go(step + 1)} className="inline-flex h-12 items-center rounded-[2px] bg-navy-900 px-6 text-sm font-medium text-ivory-50 hover:bg-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500">
            {labels.next}
          </button>
        ) : (
          <SubmitButton pending={pending} label={labels.submit} pendingLabel={labels.sending} />
        )}
      </div>
    </form>
  );
}
