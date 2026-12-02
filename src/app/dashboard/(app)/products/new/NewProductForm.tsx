"use client";

import { useActionState } from "react";
import type { ActionState } from "../../action-state";
import { createProductAction } from "../actions";
import { Message, inputClass, labelText } from "../../form-bits";

export function NewProductForm({
  destinations,
  defaultType,
}: {
  destinations: { id: string; name: string }[];
  defaultType: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createProductAction, {
    status: "idle",
  });
  return (
    <form
      action={action}
      className="flex max-w-xl flex-col gap-4 rounded-xl border border-grey-200 bg-white p-6 shadow-card"
    >
      <fieldset className="flex flex-col gap-2">
        <legend className={labelText}>What are you adding?</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="type" value="EXCURSION" defaultChecked={defaultType !== "TOUR"} />{" "}
          Excursion (a day or less)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="type" value="TOUR" defaultChecked={defaultType === "TOUR"} /> Tour
          (several days)
        </label>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Main destination</span>
        <select name="primaryDestinationId" required className={inputClass} defaultValue="">
          <option value="" disabled>
            Choose a destination
          </option>
          {destinations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>Title in English</span>
        <input name="title" required minLength={3} maxLength={200} className={inputClass} />
        <span className="text-sm text-grey-500">
          You can change it later and add the other languages in the editor.
        </span>
      </label>
      <Message state={state} />
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-admin-900 px-4 py-2 text-sm text-white disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create draft"}
      </button>
    </form>
  );
}
