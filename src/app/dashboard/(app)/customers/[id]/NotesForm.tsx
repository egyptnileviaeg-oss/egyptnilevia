"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../../action-state";
import { areaClass, Message, secondaryButton } from "../../form-bits";
import { saveCustomerNotesAction } from "../actions";

export function NotesForm({ id, notes }: { id: string; notes: string }) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const text = String(new FormData(e.currentTarget).get("notes") ?? "");
        start(async () => setState(await saveCustomerNotesAction(id, text)));
      }}
    >
      <label htmlFor="customer-notes" className="text-sm font-medium text-admin-900">
        Staff notes (the customer never sees these)
      </label>
      <textarea
        id="customer-notes"
        name="notes"
        defaultValue={notes}
        rows={4}
        maxLength={5000}
        className={areaClass}
      />
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save notes"}
      </button>
    </form>
  );
}
