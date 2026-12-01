"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "../action-state";
import {
  areaClass,
  dangerButton,
  hintText,
  inputClass,
  labelText,
  Message,
  primaryButton,
  secondaryButton,
  smallButton,
} from "../form-bits";
import { recordPaymentAction, refundPaymentAction, verifyPaymentAction } from "./actions";

const idle: ActionState = { status: "idle" };

/** Approve or reject a transfer the traveller reported. */
export function VerifyForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(verifyPaymentAction, idle);
  const [rejecting, setRejecting] = useState(false);
  if (state.status === "success") return <Message state={state} />;
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      {rejecting ? (
        <>
          <label className={labelText} htmlFor={`reason-${id}`}>
            Why is it rejected? (sent to the traveller)
          </label>
          <textarea
            id={`reason-${id}`}
            name="reason"
            rows={2}
            required
            minLength={3}
            maxLength={500}
            className={areaClass}
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="decision" value="reject" disabled={pending} className={dangerButton}>
              {pending ? "Saving…" : "Reject payment"}
            </button>
            <button type="button" onClick={() => setRejecting(false)} className={smallButton}>
              Back
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="submit" name="decision" value="approve" disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : "Approve: money received"}
          </button>
          <button type="button" onClick={() => setRejecting(true)} className={dangerButton}>
            Reject
          </button>
        </div>
      )}
      <Message state={state} />
    </form>
  );
}

const METHODS = [
  ["CASH_ON_SITE", "Cash on site"],
  ["BANK_TRANSFER", "Bank transfer"],
  ["INSTAPAY", "InstaPay"],
  ["VODAFONE_CASH", "Vodafone Cash"],
] as const;

/** Money received outside the website (cash, a transfer seen in the bank account). */
export function RecordPaymentForm({
  bookingId,
  balance,
  today,
}: {
  bookingId: string;
  balance: string;
  today: string;
}) {
  const [state, action, pending] = useActionState(recordPaymentAction, idle);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="bookingId" value={bookingId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Method</span>
          <select name="method" className={inputClass} defaultValue="CASH_ON_SITE">
            {METHODS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Amount (USD)</span>
          <input
            name="amount"
            inputMode="decimal"
            required
            defaultValue={Number(balance) > 0 ? balance : ""}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Received on (Cairo date)</span>
          <input name="paidOn" type="date" required max={today} defaultValue={today} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelText}>Bank or receipt reference (optional)</span>
          <input name="customerReference" maxLength={120} className={inputClass} />
        </label>
      </div>
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Record payment"}
      </button>
      <Message state={state} />
    </form>
  );
}

export function RefundForm({
  id,
  bookingId,
  max,
  paypal,
}: {
  id: string;
  bookingId: string;
  max: string;
  paypal: boolean;
}) {
  const [state, action, pending] = useActionState(refundPaymentAction, idle);
  const [open, setOpen] = useState(false);
  if (state.status === "success") return <Message state={state} />;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={smallButton}>
        Refund…
      </button>
    );
  return (
    <form action={action} className="mt-2 flex flex-col gap-2 rounded-[4px] border border-grey-200 p-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <label className="flex flex-col gap-1">
        <span className={labelText}>Amount to refund (USD, at most {max})</span>
        <input name="amount" inputMode="decimal" required defaultValue={max} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Reason (internal)</span>
        <textarea name="reason" rows={2} required minLength={3} maxLength={1000} className={areaClass} />
      </label>
      {paypal ? (
        <p className={hintText}>The money goes back through PayPal straight away.</p>
      ) : (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="sent" required className="mt-0.5 size-4" />I have already sent this
          money back to the traveller.
        </label>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={dangerButton}>
          {pending ? "Refunding…" : "Refund"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={smallButton}>
          Cancel
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}
