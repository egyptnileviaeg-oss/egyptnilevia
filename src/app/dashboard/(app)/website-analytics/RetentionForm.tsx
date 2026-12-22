"use client";

import { useActionState } from "react";
import type { ActionState } from "../action-state";
import { inputClass, Message, secondaryButton } from "../form-bits";
import { saveRetentionAction } from "./actions";

export function RetentionForm({ months, choices }: { months: number; choices: number[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveRetentionAction, { status: "idle" });
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-grey-700">Delete page views after</span>
        <select key={months} name="months" defaultValue={months} className={inputClass}>
          {choices.map((m) => (
            <option key={m} value={m}>
              {m} months
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={pending} className={secondaryButton}>
        Save
      </button>
      <p className="basis-full text-xs text-grey-500">
        Older views are deleted once a day and cannot be brought back. Totals then cover the remaining months.
      </p>
      <Message state={state} />
    </form>
  );
}
