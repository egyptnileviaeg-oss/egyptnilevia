"use client";

import { useActionState } from "react";
import { inputClass, labelText, Message, primaryButton } from "../form-bits";
import { changeStaffPasswordAction } from "../actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changeStaffPasswordAction, { status: "idle" });
  return (
    <form action={action} className="flex max-w-md flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className={labelText}>Current password</span>
        <input
          type="password"
          name="current"
          required
          autoComplete="current-password"
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>New password (at least 10 characters)</span>
        <input
          type="password"
          name="next"
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Repeat the new password</span>
        <input
          type="password"
          name="confirm"
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className={inputClass}
        />
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
