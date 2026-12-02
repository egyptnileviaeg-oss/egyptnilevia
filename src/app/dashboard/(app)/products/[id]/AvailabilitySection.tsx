"use client";

import { useState } from "react";
import type { ProductForEdit } from "@/server/modules/catalog-admin/products";
import {
  dangerButton,
  hintText,
  inputClass,
  labelText,
  Message,
  primaryButton,
  smallButton,
} from "../../form-bits";
import type { ActionState } from "../../action-state";
import { useSection } from "./use-section";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
type Rule = ProductForEdit["rules"][number];
export type DepartureRow = {
  id: string;
  date: string;
  time: string;
  capacity: number;
  reserved: number;
  held: number;
  left: number;
  status: string;
  isOverride: boolean;
  note: string;
  bookings: number;
};

const splitList = (v: string) =>
  v
    .split(/[\s,]+/)
    .map((x) => x.trim())
    .filter(Boolean);

function RuleForm({
  productId,
  rule,
  canEdit,
  onDone,
}: {
  productId: string;
  rule?: Rule;
  canEdit: boolean;
  onDone?: (result: ActionState) => void;
}) {
  const s = useSection(productId, "rule");
  const del = useSection(productId, "deleteRule");
  const [kind, setKind] = useState(rule?.kind ?? "WEEKLY");
  const prefix = rule ? `rule-${rule.id}` : "rule-new";
  return (
    <form
      aria-label={rule ? "Schedule" : "New schedule"}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        s.save(
          {
            id: rule?.id ?? "",
            kind,
            daysOfWeek: f.getAll("daysOfWeek").map(Number),
            dateFrom: String(f.get("dateFrom") ?? ""),
            dateTo: String(f.get("dateTo") ?? ""),
            specificDates: splitList(String(f.get("specificDates") ?? "")),
            startTimes: splitList(String(f.get("startTimes") ?? "")),
            capacity: String(f.get("capacity") ?? ""),
            active: f.get("active") === "on",
          },
          (r) => r.status === "success" && onDone?.(r),
        );
      }}
      className="flex flex-col gap-3 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
    >
      <fieldset disabled={!canEdit} className="grid gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Runs</span>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as Rule["kind"])}
            className={inputClass}
          >
            <option value="WEEKLY">Every week on chosen days</option>
            <option value="DATE_RANGE">Every day between two dates</option>
            <option value="SPECIFIC_DATES">On specific dates</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Start times (24-hour, comma separated)</span>
          <input
            name="startTimes"
            defaultValue={rule?.startTimes.join(", ") ?? "08:00"}
            required
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Places per departure</span>
          <input
            type="number"
            name="capacity"
            min={1}
            max={500}
            defaultValue={rule?.capacity ?? 12}
            required
            className={inputClass}
          />
        </label>
        {kind === "WEEKLY" && (
          <fieldset className="md:col-span-3">
            <legend className={labelText}>Days</legend>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {DAYS.map((d, i) => (
                <label key={d} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    name="daysOfWeek"
                    value={i}
                    defaultChecked={rule?.daysOfWeek.includes(i)}
                  />{" "}
                  {d}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {kind !== "SPECIFIC_DATES" && (
          <>
            <label className="flex flex-col gap-1">
              <span className={labelText}>{kind === "WEEKLY" ? "From (optional)" : "First date"}</span>
              <input type="date" name="dateFrom" defaultValue={rule?.dateFrom} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>{kind === "WEEKLY" ? "Until (optional)" : "Last date"}</span>
              <input type="date" name="dateTo" defaultValue={rule?.dateTo} className={inputClass} />
            </label>
          </>
        )}
        {kind === "SPECIFIC_DATES" && (
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className={labelText}>Dates (YYYY-MM-DD, separated by commas or lines)</span>
            <textarea
              name="specificDates"
              rows={3}
              defaultValue={rule?.specificDates.join("\n")}
              className="rounded-md border border-grey-300 p-2 text-sm"
            />
          </label>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={rule?.active ?? true} /> Active
        </label>
      </fieldset>
      <Message state={s.state.status !== "idle" ? s.state : del.state} />
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={s.pending}
            className={primaryButton}
            aria-describedby={`${prefix}-hint`}
          >
            {s.pending ? "Saving…" : rule ? "Save schedule" : "Add schedule"}
          </button>
          {rule && (
            <button
              type="button"
              disabled={del.pending}
              className={dangerButton}
              onClick={() => del.save(rule.id)}
            >
              Remove schedule
            </button>
          )}
          <span id={`${prefix}-hint`} className={`${hintText} self-center`}>
            Departures are created for the booking window; ones changed by hand are left alone.
          </span>
        </div>
      )}
    </form>
  );
}

function DepartureEditor({
  productId,
  d,
  canEdit,
}: {
  productId: string;
  d: DepartureRow;
  canEdit: boolean;
}) {
  const s = useSection(productId, "departure");
  return (
    <tr className="align-top">
      <td className="px-3 py-2 tabular-nums">
        {d.date} {d.time}
        {d.isOverride && <span className="block text-xs text-grey-500">Changed by hand</span>}
      </td>
      <td className="px-3 py-2 tabular-nums">
        {d.reserved + d.held} taken ({d.bookings} booking{d.bookings === 1 ? "" : "s"})
      </td>
      <td className="px-3 py-2" colSpan={canEdit ? 1 : 3}>
        {canEdit ? (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              s.save({ id: d.id, capacity: f.get("capacity"), status: f.get("status"), note: f.get("note") });
            }}
          >
            <input
              type="number"
              name="capacity"
              min={0}
              max={500}
              defaultValue={d.capacity}
              aria-label={`Places on ${d.date} ${d.time}`}
              className="h-9 w-20 rounded-md border border-grey-300 px-2"
            />
            <select
              name="status"
              defaultValue={d.status === "OPEN" ? "OPEN" : "CLOSED"}
              aria-label={`Status on ${d.date} ${d.time}`}
              className="h-9 rounded-md border border-grey-300 px-2"
            >
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </select>
            <input
              name="note"
              defaultValue={d.note}
              maxLength={500}
              placeholder="Staff note"
              aria-label={`Note for ${d.date} ${d.time}`}
              className="h-9 w-48 rounded-md border border-grey-300 px-2"
            />
            <button type="submit" disabled={s.pending} className={smallButton}>
              Save
            </button>
            <Message state={s.state} />
          </form>
        ) : (
          <span>
            {d.capacity} places · {d.status === "OPEN" ? "Open" : "Closed"} {d.note && `· ${d.note}`}
          </span>
        )}
      </td>
    </tr>
  );
}

export function AvailabilitySection({
  p,
  departures,
  canEdit,
}: {
  p: ProductForEdit;
  departures: DepartureRow[];
  canEdit: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<ActionState>({ status: "idle" });
  const blackout = useSection(p.id, "blackout");
  const unblock = useSection(p.id, "removeBlackout");
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="schedules" className="flex flex-col gap-3">
        <h2 id="schedules" className="text-lg font-semibold text-admin-900">
          Schedules
        </h2>
        <p className={hintText}>
          Schedules create the departures travellers can book.{" "}
          {p.bookingMode === "INSTANT"
            ? "Instant booking needs at least one active schedule."
            : "On-request products can also be booked without a schedule; staff then confirm each date."}
        </p>
        {p.rules.map((r) => (
          <RuleForm key={r.id} productId={p.id} rule={r} canEdit={canEdit} />
        ))}
        {p.rules.length === 0 && <p className={hintText}>No schedules yet.</p>}
        {canEdit &&
          (adding ? (
            <RuleForm
              productId={p.id}
              canEdit
              onDone={(r) => {
                setAdded(r);
                setAdding(false);
              }}
            />
          ) : (
            <button
              type="button"
              className={`${smallButton} self-start`}
              onClick={() => {
                setAdded({ status: "idle" });
                setAdding(true);
              }}
            >
              Add a schedule
            </button>
          ))}
        <Message state={added} />
      </section>

      <section aria-labelledby="closed" className="flex flex-col gap-3">
        <h2 id="closed" className="text-lg font-semibold text-admin-900">
          Closed dates for this product
        </h2>
        <ul className="flex flex-col gap-1 text-sm">
          {p.blackouts.map((b) => (
            <li key={b.id} className="flex items-center gap-3">
              <span className="tabular-nums">{b.date}</span>
              <span className="text-grey-500">{b.reason}</span>
              {canEdit && (
                <button
                  type="button"
                  className={smallButton}
                  disabled={unblock.pending}
                  onClick={() => unblock.save(b.id)}
                >
                  Open again
                </button>
              )}
            </li>
          ))}
          {p.blackouts.length === 0 && <li className={hintText}>No closed dates.</li>}
        </ul>
        <Message state={unblock.state} />
        {canEdit && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const form = e.currentTarget;
              blackout.save(
                { date: f.get("date"), reason: f.get("reason") },
                (r) => r.status === "success" && form.reset(),
              );
            }}
          >
            <label className="flex flex-col gap-1">
              <span className={labelText}>Date</span>
              <input type="date" name="date" required className={inputClass} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>Reason (staff only)</span>
              <input name="reason" maxLength={200} className={inputClass} />
            </label>
            <button type="submit" disabled={blackout.pending} className={primaryButton}>
              Close this date
            </button>
            <Message state={blackout.state} />
          </form>
        )}
      </section>

      <section aria-labelledby="departures" className="flex flex-col gap-3">
        <h2 id="departures" className="text-lg font-semibold text-admin-900">
          Departures in the next 60 days
        </h2>
        <p className={hintText}>Times are Cairo time. Places can never drop below what is already taken.</p>
        <div className="relative overflow-x-auto rounded-xl border border-grey-200 bg-white shadow-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
              <tr>
                <th className="px-3 py-2 text-start font-medium">Date and time</th>
                <th className="px-3 py-2 text-start font-medium">Taken</th>
                <th className="px-3 py-2 text-start font-medium">Places, status and note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-grey-200">
              {departures.map((d) => (
                <DepartureEditor
                  key={`${d.id}-${d.capacity}-${d.status}-${d.note}`}
                  productId={p.id}
                  d={d}
                  canEdit={canEdit}
                />
              ))}
            </tbody>
          </table>
          {departures.length === 0 && <p className={`p-4 ${hintText}`}>No departures in this period.</p>}
        </div>
      </section>
    </div>
  );
}
