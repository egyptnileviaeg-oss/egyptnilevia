"use client";

import { useActionState } from "react";
import { inputClass, labelText, Message, primaryButton } from "../../form-bits";
import { saveCouponAction } from "../actions";

export type CouponDefaults = {
  id: string | null;
  code: string;
  type: "PERCENTAGE" | "FIXED";
  value: string;
  startsOn: string;
  endsOn: string;
  maxUses: string;
  maxUsesPerCustomer: string;
  minBookingAmount: string;
  active: boolean;
};

/** Create or edit a coupon. Dates are Cairo days; amounts are US dollars. */
export function CouponForm({ d }: { d: CouponDefaults }) {
  const [state, action, pending] = useActionState(saveCouponAction.bind(null, d.id), { status: "idle" });
  const field = (name: keyof CouponDefaults, label: string, props: Record<string, unknown> = {}) => (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      <input name={name} defaultValue={String(d[name] ?? "")} className={inputClass} {...props} />
    </label>
  );
  return (
    <form
      action={action}
      className="flex flex-col gap-4 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
    >
      <h2 className="font-semibold text-admin-900">{d.id ? `Edit ${d.code}` : "New coupon"}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {field("code", "Code", { required: true, maxLength: 40, autoComplete: "off" })}
        <label className="flex flex-col gap-1">
          <span className={labelText}>Discount type</span>
          <select name="type" defaultValue={d.type} className={inputClass}>
            <option value="PERCENTAGE">Percentage of the booking</option>
            <option value="FIXED">Fixed amount in US$</option>
          </select>
        </label>
        {field("value", "Value (percent or US$)", { required: true, inputMode: "decimal" })}
        {field("startsOn", "First day (optional)", { type: "date" })}
        {field("endsOn", "Last day (optional)", { type: "date" })}
        {field("minBookingAmount", "Minimum booking in US$ (optional)", { inputMode: "decimal" })}
        {field("maxUses", "Total uses allowed (optional)", { type: "number", min: 1 })}
        {field("maxUsesPerCustomer", "Uses per customer (optional)", { type: "number", min: 1 })}
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input
            type="checkbox"
            name="active"
            defaultChecked={d.active}
            className="size-4 accent-admin-900"
          />
          Switched on
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : d.id ? "Save coupon" : "Create coupon"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}
