"use client";

import type { ProductForEdit } from "@/server/modules/catalog-admin/products";
import { hintText, inputClass, labelText, Message, primaryButton } from "../../form-bits";
import { formObject, useSection } from "./use-section";

type Options = { destinations: { id: string; name: string }[]; categories: { id: string; name: string }[] };

function Num({
  name,
  label,
  value,
  min,
  max,
  hint,
}: {
  name: string;
  label: string;
  value: number | string | null;
  min?: number;
  max?: number;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      <input
        type="number"
        name={name}
        defaultValue={value ?? ""}
        min={min}
        max={max}
        className={inputClass}
      />
      {hint && <span className={hintText}>{hint}</span>}
    </label>
  );
}

export function SettingsSection({
  p,
  options,
  canEdit,
}: {
  p: ProductForEdit;
  options: Options;
  canEdit: boolean;
}) {
  const { state, pending, save } = useSection(p.id, "settings");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(formObject(e.currentTarget, ["destinationIds", "categoryIds"]));
      }}
      className="flex flex-col gap-6"
    >
      <fieldset disabled={!canEdit} className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Type</span>
          <select name="type" defaultValue={p.type} className={inputClass}>
            <option value="EXCURSION">Excursion</option>
            <option value="TOUR">Tour</option>
            <option value="CRUISE">Nile cruise</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>How travellers book</span>
          <select name="bookingMode" defaultValue={p.bookingMode} className={inputClass}>
            <option value="ON_REQUEST">On request (staff confirm each booking)</option>
            <option value="INSTANT">Instant (confirmed when places are free)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Main destination</span>
          <select name="primaryDestinationId" defaultValue={p.primaryDestinationId} className={inputClass}>
            {options.destinations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1">
          <span className={labelText}>Pricing</span>
          <input type="hidden" name="pricingModel" value="PER_PERSON" />
          <p className={`${hintText} flex min-h-10 items-center`}>
            Per person: adult, child and infant prices are set in the Prices tab.
          </p>
        </div>
        <fieldset className="flex flex-col gap-1 md:col-span-2">
          <legend className={labelText}>Also visits</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {options.destinations.map((d) => (
              <label key={d.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="destinationIds"
                  value={d.id}
                  defaultChecked={p.destinationIds.includes(d.id)}
                />
                {d.name}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-1 md:col-span-2">
          <legend className={labelText}>Categories</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {options.categories.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="categoryIds"
                  value={c.id}
                  defaultChecked={p.categoryIds.includes(c.id)}
                />
                {c.name}
              </label>
            ))}
            {options.categories.length === 0 && <span className={hintText}>No categories yet.</span>}
          </div>
        </fieldset>
        <Num
          name="durationMinutes"
          label="Duration in minutes (excursions)"
          value={p.durationMinutes}
          min={10}
          max={1440}
        />
        <Num name="durationDays" label="Duration in days (tours)" value={p.durationDays} min={1} max={60} />
        <Num
          name="minParticipants"
          label="Group size: fewest travellers"
          value={p.minParticipants}
          min={1}
          max={500}
        />
        <Num
          name="maxParticipants"
          label="Group size: most travellers (empty for no limit)"
          value={p.maxParticipants}
          min={1}
          max={500}
        />
        <Num name="minAge" label="Minimum age (empty for none)" value={p.minAge} min={0} max={99} />
        <Num
          name="cutoffHours"
          label="Book at least this many hours ahead"
          value={p.cutoffHours}
          min={0}
          max={720}
        />
        <Num
          name="childAgeMin"
          label="Child price from age"
          value={p.childAgeMin}
          min={0}
          max={17}
          hint="Younger travellers are infants."
        />
        <Num
          name="childAgeMax"
          label="Child price up to age"
          value={p.childAgeMax}
          min={0}
          max={17}
          hint="Older travellers pay the adult price."
        />
        <label className="flex flex-col gap-1">
          <span className={labelText}>Deposit</span>
          <select name="depositType" defaultValue={p.depositType ?? ""} className={inputClass}>
            <option value="">No deposit (pay in full)</option>
            <option value="PERCENTAGE">Percentage of the total</option>
            <option value="FIXED">Fixed amount in US dollars</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Deposit amount</span>
          <input
            name="depositValue"
            inputMode="decimal"
            defaultValue={p.depositValue}
            className={inputClass}
          />
          <span className={hintText}>Online payment arrives in Phase 9; this is stored for it.</span>
        </label>
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" name="isFeatured" defaultChecked={p.isFeatured} /> Feature on the home page
        </label>
      </fieldset>
      <Message state={state} />
      {canEdit && (
        <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>
          {pending ? "Saving…" : "Save settings"}
        </button>
      )}
    </form>
  );
}
