"use client";

import { useActionState } from "react";
import { cruiseAction, type PublicFormState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { ConsentBox, describedBy, Field, FormAlert, Honeypot, SubmitButton } from "./shared";

export type CruiseFormLabels = Record<
  | "name" | "email" | "phone" | "preferredContact" | "byEmail" | "byPhone" | "byWhatsapp"
  | "category" | "anyCategory" | "cabin" | "anyCabin" | "startDate" | "flexible" | "adults" | "children" | "childAges"
  | "childAgesHint" | "nationality" | "notes" | "consent" | "send" | "sending" | "sentTitle" | "sentBody" | "optional" | "honeypot",
  string
>;

const input =
  "block h-12 w-full min-w-0 max-w-full appearance-none rounded-xl border border-grey-300 bg-white px-3.5 py-2.5 text-charcoal-900 outline-none transition-colors focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600/25 aria-[invalid=true]:border-danger-600";

/** Nile cruise request: dates, category, cabin and party; the team replies with availability and a quote. */
export function CruiseRequestForm({
  locale,
  labels: l,
  cruise,
  code,
  categories,
  cabins,
  sourcePage,
  kind = "cruise",
}: {
  kind?: "cruise" | "tour";
  locale: Locale;
  labels: CruiseFormLabels;
  cruise: string;
  code: string;
  categories: { value: string; label: string }[];
  cabins: { value: string; label: string }[];
  sourcePage: string;
}) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(cruiseAction, { status: "idle" });
  if (state.status === "success") {
    return (
      <FormAlert tone="success">
        <p className="font-semibold">{l.sentTitle}</p>
        <p className="mt-1">{l.sentBody}</p>
      </FormAlert>
    );
  }
  const f = state.status === "error" ? state.fields : undefined;
  const today = new Date().toISOString().slice(0, 10);
  const text = (id: string, name: string, label: string, o: { type?: string; required?: boolean; optional?: boolean; hint?: string; min?: string; max?: number; dir?: "ltr"; autoComplete?: string; defaultValue?: string } = {}) => (
    <Field id={id} label={label} error={f?.[name]} hint={o.hint} optional={o.optional ? l.optional : undefined}>
      <input
        id={id}
        name={name}
        type={o.type ?? "text"}
        required={o.required}
        min={o.min}
        maxLength={o.type === "number" || o.type === "date" ? undefined : (o.max ?? 200)}
        dir={o.dir}
        autoComplete={o.autoComplete}
        defaultValue={o.defaultValue}
        aria-invalid={!!f?.[name]}
        aria-describedby={describedBy(id, f?.[name], o.hint)}
        className={input}
      />
    </Field>
  );
  const select = (id: string, name: string, label: string, any: string, opts: { value: string; label: string }[]) => (
    <Field id={id} label={label}>
      <select id={id} name={name} defaultValue="" className={input}>
        <option value="">{any}</option>
        {opts.map((o) => (
          <option key={o.value} value={o.label}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <form action={action} className="relative space-y-5 [&_input[type=date]]:text-start" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="sourcePage" value={sourcePage} />
      <input type="hidden" name="cruise" value={cruise} />
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="kind" value={kind} />
      <Honeypot label={l.honeypot} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      {kind === "cruise" && (
        <div className="grid gap-5 sm:grid-cols-2">
          {select("c-cat", "category", l.category, l.anyCategory, categories)}
          {select("c-cabin", "cabin", l.cabin, l.anyCabin, cabins)}
        </div>
      )}
      <div className="grid items-end gap-5 sm:grid-cols-2">
        {text("c-date", "startDate", l.startDate, { type: "date", required: true, min: today })}
        <label className="flex min-h-12 items-center gap-3 rounded-xl border border-grey-200 px-3.5 text-sm text-charcoal-900">
          <input type="checkbox" name="flexible" className="size-4 accent-teal-600" />
          {l.flexible}
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
        {text("c-adults", "adults", l.adults, { type: "number", required: true, min: "1", defaultValue: "2" })}
        {text("c-children", "children", l.children, { type: "number", min: "0", defaultValue: "0" })}
        <div className="col-span-2">{text("c-ages", "childAges", l.childAges, { optional: true, max: 80, hint: l.childAgesHint })}</div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {text("c-name", "name", l.name, { required: true, max: 120, autoComplete: "name" })}
        {text("c-nat", "nationality", l.nationality, { optional: true, max: 80, autoComplete: "country-name" })}
        {text("c-email", "email", l.email, { type: "email", required: true, max: 254, autoComplete: "email" })}
        {text("c-phone", "phone", l.phone, { type: "tel", required: true, max: 40, dir: "ltr", autoComplete: "tel" })}
      </div>
      <Field id="c-pref" label={l.preferredContact}>
        <select id="c-pref" name="preferredContact" defaultValue="whatsapp" className={input}>
          <option value="whatsapp">{l.byWhatsapp}</option>
          <option value="email">{l.byEmail}</option>
          <option value="phone">{l.byPhone}</option>
        </select>
      </Field>
      <Field id="c-notes" label={l.notes} optional={l.optional}>
        <textarea id="c-notes" name="notes" rows={4} maxLength={3000} className={`${input} h-auto py-3`} />
      </Field>
      <ConsentBox id="c-consent" label={l.consent} error={f?.consent} />
      <SubmitButton pending={pending} label={l.send} pendingLabel={l.sending} />
    </form>
  );
}
