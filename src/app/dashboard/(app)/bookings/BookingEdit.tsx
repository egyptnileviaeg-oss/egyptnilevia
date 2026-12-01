"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../action-state";
import { areaClass, inputClass, labelText, Message, primaryButton, secondaryButton } from "../form-bits";
import { assignBookingAction, updateBookingDetailsAction } from "./edit-actions";

export function AssignForm({
  id,
  current,
  staff,
  assign = assignBookingAction,
}: {
  id: string;
  current: string | null;
  staff: { id: string; name: string }[];
  assign?: (id: string, staffId: string | null) => Promise<ActionState>;
}) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const to = String(new FormData(e.currentTarget).get("staffId") ?? "");
        start(async () => setState(await assign(id, to || null)));
      }}
    >
      <label className="flex flex-col gap-1">
        <span className={labelText}>Handled by</span>
        <select name="staffId" defaultValue={current ?? ""} className={inputClass}>
          <option value="">Nobody</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Assign"}
      </button>
    </form>
  );
}

type Details = {
  contactName: string;
  contactPhone: string;
  contactCountry: string;
  pickupPointId: string;
  pickupDetails: string;
  customerNotes: string;
  travellers: { id: string; fullName: string; paxType: string }[];
};

export function DetailsForm({
  id,
  d,
  pickups,
}: {
  id: string;
  d: Details;
  pickups: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  if (!open)
    return (
      <div className="flex flex-col gap-2">
        <Message state={state} />
        <button type="button" className={`${secondaryButton} self-start`} onClick={() => setOpen(true)}>
          Change details
        </button>
      </div>
    );
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const payload = {
          contactName: f.get("contactName"),
          contactPhone: f.get("contactPhone"),
          contactCountry: String(f.get("contactCountry") ?? "").toUpperCase(),
          pickupPointId: f.get("pickupPointId") ?? "",
          pickupDetails: f.get("pickupDetails"),
          customerNotes: f.get("customerNotes"),
          travellers: d.travellers.map((t) => ({ id: t.id, fullName: f.get(`t-${t.id}`) })),
        };
        start(async () => {
          const r = await updateBookingDetailsAction(id, payload);
          setState(r);
          if (r.status === "success") setOpen(false);
        });
      }}
    >
      <p className="text-sm text-grey-500">
        Prices, dates and the number of travellers cannot be changed here. The email address belongs to the
        traveller&apos;s account.
      </p>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Contact name</span>
        <input
          name="contactName"
          defaultValue={d.contactName}
          required
          maxLength={120}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Phone</span>
        <input
          name="contactPhone"
          defaultValue={d.contactPhone}
          required
          maxLength={40}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Country code (two letters)</span>
        <input
          name="contactCountry"
          defaultValue={d.contactCountry}
          maxLength={2}
          className={`${inputClass} w-20 uppercase`}
        />
      </label>
      {pickups.length > 0 && (
        <label className="flex flex-col gap-1">
          <span className={labelText}>Pickup point</span>
          <select name="pickupPointId" defaultValue={d.pickupPointId} className={inputClass}>
            <option value="">None</option>
            {pickups.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className={labelText}>Pickup details</span>
        <textarea
          name="pickupDetails"
          defaultValue={d.pickupDetails}
          rows={2}
          maxLength={500}
          className={areaClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Notes from the traveller</span>
        <textarea
          name="customerNotes"
          defaultValue={d.customerNotes}
          rows={3}
          maxLength={2000}
          className={areaClass}
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className={labelText}>Traveller names</legend>
        {d.travellers.map((t, i) => (
          <input
            key={t.id}
            name={`t-${t.id}`}
            defaultValue={t.fullName}
            required
            maxLength={160}
            aria-label={`Traveller ${i + 1} (${t.paxType.toLowerCase()})`}
            className={inputClass}
          />
        ))}
      </fieldset>
      <Message state={state} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Save details"}
        </button>
        <button type="button" className={secondaryButton} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
