"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../action-state";
import { hintText, inputClass, labelText, Message, primaryButton, smallButton } from "../form-bits";
import { globalBlackoutAction } from "../products/actions";

export function GlobalBlackouts({
  rows,
  canEdit,
}: {
  rows: { id: string; date: string; reason: string }[];
  canEdit: boolean;
}) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1 text-sm">
        {rows.map((b) => (
          <li key={b.id} className="flex items-center gap-3">
            <span className="tabular-nums">{b.date}</span>
            <span className="text-grey-500">{b.reason}</span>
            {canEdit && (
              <button
                type="button"
                className={smallButton}
                disabled={pending}
                onClick={() => start(async () => setState(await globalBlackoutAction("remove", b.id)))}
              >
                Open again
              </button>
            )}
          </li>
        ))}
        {rows.length === 0 && <li className={hintText}>No dates are closed for all products.</li>}
      </ul>
      {canEdit && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const form = e.currentTarget;
            start(async () => {
              const r = await globalBlackoutAction("add", { date: f.get("date"), reason: f.get("reason") });
              setState(r);
              if (r.status === "success") form.reset();
            });
          }}
        >
          <label className="flex flex-col gap-1">
            <span className={labelText}>Date</span>
            <input type="date" name="date" required className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Reason (staff only)</span>
            <input name="reason" maxLength={200} className={inputClass} />
          </label>
          <button type="submit" disabled={pending} className={primaryButton}>
            Close for all products
          </button>
        </form>
      )}
      <Message state={state} />
    </div>
  );
}
