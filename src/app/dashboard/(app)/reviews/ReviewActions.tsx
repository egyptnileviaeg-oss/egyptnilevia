"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../action-state";
import { dangerButton, Message, primaryButton, secondaryButton } from "../form-bits";
import { moderateReviewAction } from "../customers/actions";

export function ReviewActions({ id, status }: { id: string; status: string }) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const act = (s: string, reason?: string) =>
    start(async () => setState(await moderateReviewAction(id, s, reason)));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {status !== "APPROVED" && (
          <button type="button" disabled={pending} className={primaryButton} onClick={() => act("APPROVED")}>
            Publish
          </button>
        )}
        {status === "APPROVED" && (
          <button type="button" disabled={pending} className={secondaryButton} onClick={() => act("HIDDEN")}>
            Hide from the website
          </button>
        )}
        {status === "PENDING" && !rejecting && (
          <button
            type="button"
            disabled={pending}
            className={dangerButton}
            onClick={() => setRejecting(true)}
          >
            Reject…
          </button>
        )}
      </div>
      {rejecting && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            act("REJECTED", String(new FormData(e.currentTarget).get("reason") ?? ""));
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            Reason (for staff; the traveller is told only that it was not published)
            <textarea
              name="reason"
              required
              minLength={5}
              maxLength={1000}
              rows={2}
              className="rounded-[4px] border border-grey-300 p-2"
            />
          </label>
          <button type="submit" disabled={pending} className={`${dangerButton} self-start`}>
            Reject review
          </button>
        </form>
      )}
      <Message state={state} />
    </div>
  );
}
