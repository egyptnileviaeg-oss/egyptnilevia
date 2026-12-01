"use client";

import { useActionState } from "react";
import { supportReplyAction, type ActionState } from "../actions";

/** Staff reply: the customer sees it in their account and gets an email in their language. */
export function SupportReplyForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(supportReplyAction, {
    status: "idle",
  });
  return (
    <form
      action={action}
      key={state.status === "success" ? state.message : "form"}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <label htmlFor="reply-body" className="text-sm font-medium text-navy-900">
        Reply to the customer
      </label>
      <textarea
        id="reply-body"
        name="body"
        rows={5}
        required
        minLength={10}
        maxLength={5000}
        className="rounded-[4px] border border-grey-300 p-2.5 text-sm"
      />
      {state.status === "error" && (
        <p role="alert" className="text-sm text-danger-600">
          {state.message}
        </p>
      )}
      {state.status === "success" && (
        <p role="status" className="text-sm text-success-600">
          Reply sent.
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-[4px] bg-navy-900 px-4 py-2 text-sm text-white disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send reply"}
      </button>
    </form>
  );
}
