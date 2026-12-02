"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "../../action-state";
import { dangerButton, hintText, Message, primaryButton, secondaryButton } from "../../form-bits";
import { archiveProductAction } from "../actions";
import { useSection } from "./use-section";

export function PublishPanel({
  productId,
  status,
  problems,
  canPublish,
  canArchive,
}: {
  productId: string;
  status: string;
  problems: string[];
  canPublish: boolean;
  canArchive: boolean;
}) {
  const pub = useSection(productId, status === "PUBLISHED" ? "unpublish" : "publish");
  const [archiveState, archive, archiving] = useActionState<ActionState, FormData>(archiveProductAction, {
    status: "idle",
  });
  const [confirm, setConfirm] = useState(false);
  return (
    <aside
      aria-label="Publishing"
      className="flex flex-col gap-3 rounded-xl border border-grey-200 bg-white p-4 shadow-card"
    >
      {status !== "PUBLISHED" && problems.length > 0 && (
        <div>
          <p className="text-sm font-medium text-admin-900">Before it can be published:</p>
          <ul className="mt-1 list-disc ps-5 text-sm text-grey-700">
            {problems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {status !== "PUBLISHED" && problems.length === 0 && (
        <p className={hintText}>Everything needed is in place.</p>
      )}
      <Message state={pub.state} />
      <div className="flex flex-wrap gap-2">
        {canPublish &&
          (status === "PUBLISHED" ? (
            <button
              type="button"
              disabled={pub.pending}
              className={secondaryButton}
              onClick={() => pub.save(null)}
            >
              Unpublish
            </button>
          ) : (
            <button
              type="button"
              disabled={pub.pending || problems.length > 0}
              className={primaryButton}
              onClick={() => pub.save(null)}
            >
              {pub.pending ? "Publishing…" : "Publish"}
            </button>
          ))}
        {canArchive && !confirm && (
          <button type="button" className={dangerButton} onClick={() => setConfirm(true)}>
            Archive…
          </button>
        )}
      </div>
      {canArchive && confirm && (
        <form action={archive} className="flex flex-col gap-2 rounded-md bg-danger-50 p-3">
          <input type="hidden" name="id" value={productId} />
          <p className="text-sm">
            Archiving removes the product from the website and closes its future departures. Past bookings
            keep their details. Products with upcoming bookings cannot be archived.
          </p>
          <Message state={archiveState} />
          <div className="flex gap-2">
            <button type="submit" disabled={archiving} className={dangerButton}>
              {archiving ? "Archiving…" : "Archive this product"}
            </button>
            <button type="button" className={secondaryButton} onClick={() => setConfirm(false)}>
              Keep it
            </button>
          </div>
        </form>
      )}
    </aside>
  );
}
