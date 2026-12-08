"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../action-state";
import { areaClass, hintText, inputClass, labelText, Message, primaryButton } from "../form-bits";
import { saveSettingsAction } from "./actions";

type Settings = {
  company: Record<"legalName" | "email" | "phone" | "whatsapp" | "address" | "licence" | "extraPhones" | "extraEmails", string>;
  enquiryEmail: string;
  bookingEmail: string;
  paymentHoldHours: number;
  requestHoldHours: number;
  horizonDays: number;
  requirePrepayment: boolean;
  social: { platform: string; url: string; enabled: boolean }[];
};

const PLATFORM: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X",
  linkedin: "LinkedIn",
  tripadvisor: "Tripadvisor",
};

export function SettingsForm({ s }: { s: Settings }) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const field = (
    name: string,
    label: string,
    value: string | number,
    opts: { type?: string; max?: number; hint?: string; rows?: number } = {},
  ) => (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      {opts.rows ? (
        <textarea
          name={name}
          defaultValue={value}
          rows={opts.rows}
          maxLength={opts.max}
          className={areaClass}
        />
      ) : (
        <input
          name={name}
          type={opts.type ?? "text"}
          defaultValue={value}
          maxLength={opts.max}
          className={inputClass}
        />
      )}
      {opts.hint && <span className={hintText}>{opts.hint}</span>}
    </label>
  );
  return (
    <form
      className="flex max-w-3xl flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => String(f.get(k) ?? "");
        start(async () =>
          setState(
            await saveSettingsAction({
              company: {
                legalName: g("legalName"),
                email: g("email"),
                phone: g("phone"),
                whatsapp: g("whatsapp"),
                address: g("address"),
                licence: g("licence"),
                extraPhones: g("extraPhones"),
                extraEmails: g("extraEmails"),
              },
              enquiryEmail: g("enquiryEmail"),
              bookingEmail: g("bookingEmail"),
              paymentHoldHours: g("paymentHoldHours"),
              requestHoldHours: g("requestHoldHours"),
              horizonDays: g("horizonDays"),
              social: s.social.map((x) => ({
                platform: x.platform,
                url: g(`social-${x.platform}`),
                enabled: f.get(`show-${x.platform}`) === "on",
              })),
            }),
          ),
        );
      }}
    >
      <fieldset className="grid gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card md:grid-cols-2">
        <legend className="px-1 text-lg font-semibold text-admin-900">Company details</legend>
        <p className={`${hintText} md:col-span-2`}>
          Shown in the website footer and on the contact page. Empty fields are left out.
        </p>
        {field("legalName", "Registered company name", s.company.legalName, { max: 200 })}
        {field("licence", "Tourism licence number", s.company.licence, { max: 120 })}
        {field("email", "Public email", s.company.email, { type: "email", max: 254 })}
        {field("phone", "Public phone", s.company.phone, { max: 40 })}
        {field("whatsapp", "WhatsApp number", s.company.whatsapp, {
          max: 40,
          hint: "With the country code. Travellers get a WhatsApp link.",
        })}
        {field("address", "Office address", s.company.address, { max: 500, rows: 3 })}
        {field("extraPhones", "More phone numbers (optional)", s.company.extraPhones, {
          max: 500,
          rows: 3,
          hint: "One per line, shown on the contact page. Add a name after a dash if you like: +20 100 000 0000 – Reservations",
        })}
        {field("extraEmails", "More email addresses (optional)", s.company.extraEmails, {
          max: 1000,
          rows: 3,
          hint: "One per line, shown on the contact page.",
        })}
      </fieldset>
      <fieldset className="grid gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card md:grid-cols-2">
        <legend className="px-1 text-lg font-semibold text-admin-900">Social networks</legend>
        {s.social.map((x) => (
          <div key={x.platform} className="flex flex-col gap-1">
            <label htmlFor={`social-${x.platform}`} className={labelText}>
              {PLATFORM[x.platform] ?? x.platform} link
            </label>
            <input
              id={`social-${x.platform}`}
              name={`social-${x.platform}`}
              type="url"
              defaultValue={x.url}
              placeholder="https://"
              maxLength={500}
              className={inputClass}
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`show-${x.platform}`} defaultChecked={x.enabled} /> Show on the
              website
            </label>
          </div>
        ))}
      </fieldset>
      <fieldset className="grid gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card md:grid-cols-2">
        <legend className="px-1 text-lg font-semibold text-admin-900">Staff notices</legend>
        {field("enquiryEmail", "Email for new enquiries", s.enquiryEmail, { type: "email", max: 254 })}
        {field("bookingEmail", "Email for new bookings", s.bookingEmail, {
          type: "email",
          max: 254,
          hint: "Leave empty to use the enquiries address.",
        })}
      </fieldset>
      <fieldset className="grid gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card md:grid-cols-3">
        <legend className="px-1 text-lg font-semibold text-admin-900">Bookings</legend>
        {field("requestHoldHours", "Hours a request keeps its places", s.requestHoldHours, {
          type: "number",
          hint: "While the team checks it.",
        })}
        {field("paymentHoldHours", "Hours to pay before places are released", s.paymentHoldHours, {
          type: "number",
        })}
        {field("horizonDays", "Days ahead that can be booked", s.horizonDays, {
          type: "number",
          hint: "Between 30 and 730.",
        })}
        <p className={`${hintText} md:col-span-3`}>
          Payment before confirmation is {s.requirePrepayment ? "on" : "off"}. It can be changed when online
          payment is added (Phase 9).
        </p>
      </fieldset>
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>
        {pending ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
