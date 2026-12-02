"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { ActionState } from "../action-state";
import { inputClass, Message, smallButton } from "../form-bits";
import { deleteFolderAction, saveFolderAction } from "./actions";

export function Folders({
  folders,
  current,
  canEdit,
  base,
}: {
  folders: { id: string; name: string; count: number }[];
  current?: string;
  canEdit: boolean;
  base: string;
}) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const chip =
    "rounded-full border border-grey-200 px-3 py-1 text-sm aria-[current=page]:border-admin-900 aria-[current=page]:bg-admin-900 aria-[current=page]:text-white";
  return (
    <div className="flex flex-col gap-2">
      <nav aria-label="Folders" className="flex flex-wrap items-center gap-2">
        <Link href={base} aria-current={!current ? "page" : undefined} className={chip}>
          All
        </Link>
        <Link
          href={`${base}?folder=none`}
          aria-current={current === "none" ? "page" : undefined}
          className={chip}
        >
          No folder
        </Link>
        {folders.map((f) => (
          <span key={f.id} className="flex items-center gap-1">
            <Link
              href={`${base}?folder=${f.id}`}
              aria-current={current === f.id ? "page" : undefined}
              className={chip}
            >
              {f.name} <span className="opacity-70">({f.count})</span>
            </Link>
            {canEdit && current === f.id && (
              <>
                <button
                  type="button"
                  className={smallButton}
                  disabled={pending}
                  onClick={() => {
                    const name = prompt("New folder name", f.name);
                    if (name) start(async () => setState(await saveFolderAction(f.id, name)));
                  }}
                >
                  Rename
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={pending}
                  onClick={() => start(async () => setState(await deleteFolderAction(f.id)))}
                >
                  Delete folder
                </button>
              </>
            )}
          </span>
        ))}
      </nav>
      {canEdit && (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const name = String(new FormData(form).get("name") ?? "");
            start(async () => {
              const r = await saveFolderAction(null, name);
              setState(r);
              if (r.status === "success") form.reset();
            });
          }}
        >
          <label htmlFor="new-folder" className="sr-only">
            New folder name
          </label>
          <input
            id="new-folder"
            name="name"
            maxLength={120}
            placeholder="New folder name"
            className={`${inputClass} w-48`}
          />
          <button type="submit" disabled={pending} className={smallButton}>
            Add folder
          </button>
        </form>
      )}
      <Message state={state} />
    </div>
  );
}
