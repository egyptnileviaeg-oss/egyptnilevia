"use client";

import { useActionState } from "react";
import { inputClass, labelText, Message, primaryButton } from "../../form-bits";
import { saveRedirectAction } from "../actions";

export function RedirectForm() {
  const [state, action, pending] = useActionState(saveRedirectAction, { status: "idle" });
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Old address</span>
          <input name="fromPath" required maxLength={500} placeholder="/en/old-tour-name" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>New address</span>
          <input name="toPath" required maxLength={500} placeholder="/en/tours/new-tour-name" className={inputClass} />
        </label>
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>
        {pending ? "Saving…" : "Add redirect"}
      </button>
    </form>
  );
}
