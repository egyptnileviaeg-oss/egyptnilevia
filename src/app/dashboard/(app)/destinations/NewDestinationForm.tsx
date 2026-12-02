"use client";

import { useActionState } from "react";
import type { ActionState } from "../action-state";
import { inputClass, labelText, Message, primaryButton } from "../form-bits";
import { createDestinationAction } from "./actions";

export function NewDestinationForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createDestinationAction, {
    status: "idle",
  });
  return (
    <form
      action={action}
      className="flex flex-wrap items-end gap-3 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
    >
      <label className="flex flex-col gap-1">
        <span className={labelText}>New destination, English name</span>
        <input name="name" required minLength={2} maxLength={160} className={inputClass} />
      </label>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Adding…" : "Add destination"}
      </button>
      <Message state={state} />
    </form>
  );
}
