"use client";

import { useActionState } from "react";
import { transferAction, type PublicFormState } from "@/app/[locale]/(site)/actions";
import type { Locale } from "@/i18n/config";
import { ConsentBox, describedBy, Field, FormAlert, Honeypot, SubmitButton } from "./shared";

export type TransferFormLabels = Record<
  | "name" | "email" | "phone" | "preferredContact" | "byEmail" | "byPhone" | "byWhatsapp"
  | "reqType" | "anyType" | "reqMode" | "anyMode" | "modeCar" | "modeBus" | "modeAir" | "reqVehicle" | "anyVehicle"
  | "pickup" | "pickupHint" | "dropoff" | "arrivalDate" | "arrivalTime" | "departureDate" | "flight"
  | "adults" | "children" | "suitcases" | "notes" | "consent" | "send" | "sending" | "sentTitle" | "sentBody"
  | "optional" | "honeypot",
  string
>;

const input =
  "block h-12 w-full min-w-0 max-w-full appearance-none rounded-xl border border-grey-300 bg-white px-3.5 py-2.5 text-charcoal-900 outline-none transition-colors focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600/25 aria-[invalid=true]:border-danger-600";

/** Premium Transfers request: route, dates, group and vehicle; sent to the team as an enquiry. */
export function TransferRequestForm({
  locale,
  labels: l,
  types,
  vehicles,
  places,
  defaultType,
  sourcePage,
}: {
  locale: Locale;
  labels: TransferFormLabels;
  types: string[];
  vehicles: string[];
  places: string[];
  defaultType?: string;
  sourcePage: string;
}) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(transferAction, { status: "idle" });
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
  const text = (id: string, name: string, label: string, opts: { type?: string; required?: boolean; optional?: boolean; hint?: string; list?: string; min?: string; max?: number; dir?: "ltr"; autoComplete?: string; defaultValue?: string } = {}) => (
    <Field id={id} label={label} error={f?.[name]} hint={opts.hint} optional={opts.optional ? l.optional : undefined}>
      <input
        id={id}
        name={name}
        type={opts.type ?? "text"}
        required={opts.required}
        list={opts.list}
        min={opts.min}
        maxLength={opts.type === "number" || opts.type === "date" || opts.type === "time" ? undefined : (opts.max ?? 200)}
        dir={opts.dir}
        autoComplete={opts.autoComplete}
        defaultValue={opts.defaultValue}
        aria-invalid={!!f?.[name]}
        aria-describedby={describedBy(id, f?.[name], opts.hint)}
        className={input}
      />
    </Field>
  );
  return (
    <form action={action} className="relative space-y-5 [&_input[type=date]]:text-start [&_input[type=time]]:text-start" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="sourcePage" value={sourcePage} />
      <Honeypot label={l.honeypot} />
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-3">
        <Field id="t-type" label={l.reqType}>
          <select id="t-type" name="transferType" defaultValue={defaultType ?? ""} className={input}>
            <option value="">{l.anyType}</option>
            {types.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field id="t-mode" label={l.reqMode}>
          <select id="t-mode" name="mode" defaultValue="" className={input}>
            <option value="">{l.anyMode}</option>
            <option value="car">{l.modeCar}</option>
            <option value="bus">{l.modeBus}</option>
            <option value="air">{l.modeAir}</option>
          </select>
        </Field>
        <Field id="t-vehicle" label={l.reqVehicle}>
          <select id="t-vehicle" name="vehicle" defaultValue="" className={input}>
            <option value="">{l.anyVehicle}</option>
            {vehicles.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
      </div>
      <datalist id="t-places">
        {places.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <div className="grid gap-5 sm:grid-cols-2">
        {text("t-pickup", "pickup", l.pickup, { required: true, list: "t-places", hint: l.pickupHint })}
        {text("t-dropoff", "dropoff", l.dropoff, { required: true, list: "t-places" })}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {text("t-arrival", "arrivalDate", l.arrivalDate, { type: "date", required: true, min: today })}
        {text("t-time", "arrivalTime", l.arrivalTime, { type: "time", optional: true })}
        {text("t-departure", "departureDate", l.departureDate, { type: "date", optional: true, min: today })}
        {text("t-flight", "flight", l.flight, { optional: true, max: 40, dir: "ltr" })}
      </div>
      <div className="grid grid-cols-3 gap-3 sm:gap-5">
        {text("t-adults", "adults", l.adults, { type: "number", required: true, min: "1", defaultValue: "2" })}
        {text("t-children", "children", l.children, { type: "number", min: "0", defaultValue: "0" })}
        {text("t-bags", "luggage", l.suitcases, { type: "number", min: "0", defaultValue: "2" })}
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        {text("t-name", "name", l.name, { required: true, max: 120, autoComplete: "name" })}
        {text("t-email", "email", l.email, { type: "email", required: true, max: 254, autoComplete: "email" })}
        {text("t-phone", "phone", l.phone, { type: "tel", required: true, max: 40, dir: "ltr", autoComplete: "tel" })}
      </div>
      <Field id="t-pref" label={l.preferredContact}>
        <select id="t-pref" name="preferredContact" defaultValue="whatsapp" className={input}>
          <option value="whatsapp">{l.byWhatsapp}</option>
          <option value="email">{l.byEmail}</option>
          <option value="phone">{l.byPhone}</option>
        </select>
      </Field>
      <Field id="t-notes" label={l.notes} optional={l.optional}>
        <textarea id="t-notes" name="notes" rows={4} maxLength={3000} className={`${input} h-auto py-3`} />
      </Field>
      <ConsentBox id="t-consent" label={l.consent} error={f?.consent} />
      <SubmitButton pending={pending} label={l.send} pendingLabel={l.sending} />
    </form>
  );
}
