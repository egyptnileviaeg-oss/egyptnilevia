"use client";

import { useActionState } from "react";
import { localeInfo, locales } from "@/i18n/config";
import { inputClass, labelText, Message, primaryButton } from "../../form-bits";
import { createGuideAction } from "./actions";

export function NewGuideForm({
  destinations,
  autoFocus,
}: {
  destinations: { id: string; name: string; published: boolean }[];
  autoFocus?: boolean;
}) {
  const [state, action, pending] = useActionState(createGuideAction, { status: "idle" });
  if (destinations.length === 0)
    return <p className="mt-4 text-sm text-grey-500">Every destination already has a guide.</p>;
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-4">
      <label className="flex min-w-60 flex-col gap-1">
        <span className={labelText}>Destination</span>
        <select name="destinationId" required className={inputClass} autoFocus={autoFocus} defaultValue="">
          <option value="" disabled>
            Select a destination
          </option>
          {destinations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
              {d.published ? "" : " (not published)"}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelText}>First language</span>
        <select name="locale" defaultValue="en" className={inputClass}>
          {locales.map((l) => (
            <option key={l} value={l}>
              {localeInfo[l].englishName}
            </option>
          ))}
        </select>
      </label>
      <label className="flex h-10 items-center gap-2 text-sm">
        <input type="checkbox" name="featured" /> Feature this city guide
      </label>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Creating…" : "Create draft guide"}
      </button>
      <div className="basis-full">
        <Message state={state} />
      </div>
    </form>
  );
}
