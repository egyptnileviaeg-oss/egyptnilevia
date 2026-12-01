"use client";

import { useActionState } from "react";
import {
  addBookingNoteAction,
  cancelBookingAction,
  confirmBookingAction,
  type ActionState,
} from "../actions";

const idle: ActionState = { status: "idle" };

function Message({ state }: { state: ActionState }) {
  if (state.status === "idle") return null;
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={state.status === "error" ? "text-sm text-danger-600" : "text-sm text-success-600"}
    >
      {state.message}
    </p>
  );
}

export function ConfirmForm({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState(confirmBookingAction, idle);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-[4px] bg-navy-900 px-4 py-2 text-sm text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : label}
      </button>
      <Message state={state} />
    </form>
  );
}

export function CancelForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelBookingAction, idle);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="cancel-reason" className="text-sm font-medium text-navy-900">
        Reason for cancelling (internal; the traveller gets a standard email)
      </label>
      <textarea
        id="cancel-reason"
        name="reason"
        rows={2}
        required
        minLength={3}
        maxLength={1000}
        className="rounded-[4px] border border-grey-300 p-2.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-[4px] border border-danger-600 px-4 py-2 text-sm text-danger-600 disabled:opacity-60"
      >
        {pending ? "Saving…" : "Cancel booking"}
      </button>
      <Message state={state} />
    </form>
  );
}

export function BookingNoteForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(addBookingNoteAction, idle);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="booking-note" className="text-sm font-medium text-navy-900">
        Add an internal note
      </label>
      <textarea
        id="booking-note"
        name="body"
        rows={3}
        required
        maxLength={5000}
        className="rounded-[4px] border border-grey-300 p-2.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-[4px] bg-navy-900 px-4 py-2 text-sm text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Add note"}
      </button>
      <Message state={state} />
    </form>
  );
}
