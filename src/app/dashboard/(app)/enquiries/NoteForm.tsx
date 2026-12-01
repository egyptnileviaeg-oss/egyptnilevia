"use client";

import { useActionState } from "react";
import { addEnquiryNoteAction, type ActionState } from "../actions";

export function NoteForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addEnquiryNoteAction, {
    status: "idle",
  });
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="note-body" className="text-sm font-medium text-navy-900">
        Add an internal note
      </label>
      <textarea
        id="note-body"
        name="body"
        rows={3}
        required
        maxLength={5000}
        className="rounded-[4px] border border-grey-300 p-2.5 text-sm"
      />
      {state.status !== "idle" && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={state.status === "error" ? "text-sm text-danger-600" : "text-sm text-success-600"}
        >
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-[4px] bg-navy-900 px-4 py-2 text-sm text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Add note"}
      </button>
    </form>
  );
}
