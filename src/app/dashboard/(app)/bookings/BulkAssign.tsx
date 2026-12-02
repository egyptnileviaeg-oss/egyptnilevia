"use client";

import { useActionState, useEffect, useRef } from "react";
import { useToast } from "@/components/ui/Feedback";
import { secondaryLink } from "../ui";
import { bulkAssignAction } from "./edit-actions";

export const BULK_FORM = "bulk-bookings";

/** Assigns the ticked bookings on this page to one team member (or clears it). Rows tick into this form. */
export function BulkAssign({ staff }: { staff: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(bulkAssignAction, { status: "idle" });
  const { notify } = useToast();
  const shown = useRef(state);
  useEffect(() => {
    if (state !== shown.current && state.status !== "idle") {
      shown.current = state;
      notify(state.message, state.status === "error" ? "error" : "success");
    }
  }, [state, notify]);
  const tickAll = (on: boolean) =>
    document
      .querySelectorAll<HTMLInputElement>(`input[form="${BULK_FORM}"][name="ids"]`)
      .forEach((c) => (c.checked = on));
  return (
    <form
      id={BULK_FORM}
      action={action}
      className="flex flex-wrap items-end gap-2 rounded-xl border border-grey-200 bg-white p-3 text-sm shadow-card"
    >
      <span className="me-auto self-center text-grey-700">Ticked bookings on this page:</span>
      <button type="button" className={secondaryLink} onClick={() => tickAll(true)}>
        Tick all
      </button>
      <button type="button" className={secondaryLink} onClick={() => tickAll(false)}>
        Clear ticks
      </button>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-grey-700">Assign to</span>
        <select name="staffId" className="h-9 rounded-md border border-grey-300 bg-white px-2">
          <option value="">Nobody (remove)</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-9 items-center rounded-md bg-admin-900 px-3.5 font-medium text-white hover:bg-admin-800 disabled:opacity-60"
      >
        {pending ? "Saving…" : "Apply"}
      </button>
    </form>
  );
}
