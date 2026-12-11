"use client";

import { useActionState } from "react";
import { inputClass, labelText, Message, secondaryButton } from "../form-bits";
import { disableTwoFactorAction } from "../actions";

/** Turns two-step sign-in off after the staff member confirms their password. */
export function TwoFactorOff() {
  const [state, action, pending] = useActionState(disableTwoFactorAction, { status: "idle" });
  return (
    <form action={action} className="mt-4 flex max-w-md flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className={labelText}>Password, to turn two-step sign-in off</span>
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          className={inputClass}
        />
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Turning off…" : "Turn off two-step sign-in"}
      </button>
    </form>
  );
}
