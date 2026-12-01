"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../../action-state";
import { dangerButton, Message } from "../../form-bits";
import { emptyTrashAction } from "../actions";

export function EmptyTrash() {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <Message state={state} />
      <button
        type="button"
        className={dangerButton}
        disabled={pending}
        onClick={() =>
          confirm("Delete every file in the Trash for good?") &&
          start(async () => setState(await emptyTrashAction()))
        }
      >
        Empty Trash
      </button>
    </div>
  );
}
