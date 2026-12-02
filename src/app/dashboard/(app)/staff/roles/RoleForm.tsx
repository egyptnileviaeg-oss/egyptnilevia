"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../../action-state";
import { dangerButton, hintText, inputClass, labelText, Message, primaryButton } from "../../form-bits";
import { deleteRoleAction, saveRoleAction } from "./actions";

export type RoleRow = {
  id: string;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  staff: number;
  permissions: string[];
  fixed: boolean;
  editable: boolean;
};

const ACTION_LABEL: Record<string, string> = { view_own: "view own" };

export function RoleForm({
  role,
  catalogue,
  grantable,
}: {
  role?: RoleRow;
  catalogue: [string, readonly string[]][];
  grantable: string[];
}) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const editable = !role || role.editable;
  const has = new Set(role?.permissions ?? []);
  const all = has.has("*");
  const can = new Set(grantable);
  const id = role?.id ?? "new";
  return (
    <form
      aria-label={role ? `Role ${role.name}` : "New role"}
      className="flex flex-col gap-4 rounded-xl border border-grey-200 bg-white p-5 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const form = e.currentTarget;
        start(async () => {
          const r = await saveRoleAction(role?.id ?? null, {
            name: String(f.get("name") ?? ""),
            description: String(f.get("description") ?? ""),
            permissions: f.getAll("permissions").map(String),
          });
          setState(r);
          if (!role && r.status === "success") form.reset();
        });
      }}
    >
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className={labelText}>Name</span>
          <input
            name="name"
            defaultValue={role?.name}
            required
            minLength={3}
            maxLength={120}
            disabled={!editable}
            className={`${inputClass} w-64`}
          />
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className={labelText}>Description</span>
          <input
            name="description"
            defaultValue={role?.description}
            maxLength={500}
            disabled={!editable}
            className={inputClass}
          />
        </label>
        {role && (
          <span className={hintText}>
            {role.staff} staff member{role.staff === 1 ? "" : "s"} · {role.isSystem ? "built-in" : "custom"}
          </span>
        )}
      </div>
      {role?.fixed ? (
        <p className={hintText}>Holds every permission. This role cannot be changed.</p>
      ) : (
        <details open={!role}>
          <summary className="cursor-pointer text-sm font-medium text-admin-900">
            Permissions ({all ? "all" : has.size})
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {catalogue.map(([resource, actions]) => (
              <fieldset key={resource} className="rounded-md border border-grey-200 p-3">
                <legend className="px-1 text-sm font-medium capitalize">{resource}</legend>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {actions.map((a) => {
                    const key = `${resource}:${a}`;
                    return (
                      <label key={key} className="flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          name="permissions"
                          value={key}
                          id={`${id}-${key}`}
                          defaultChecked={all || has.has(key)}
                          disabled={!editable || !can.has(key)}
                        />
                        {ACTION_LABEL[a] ?? a}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
          {editable && (
            <p className={`${hintText} mt-2`}>
              Permissions you do not hold yourself cannot be granted and are greyed out.
            </p>
          )}
        </details>
      )}
      {role && !role.fixed && !role.editable && (
        <p className={hintText}>
          This role holds permissions you do not have, so only someone with all of them can change it.
        </p>
      )}
      <Message state={state} />
      {editable && (
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : role ? "Save role" : "Create role"}
          </button>
          {role && !role.isSystem && role.staff === 0 && (
            <button
              type="button"
              disabled={pending}
              className={dangerButton}
              onClick={() => {
                if (window.confirm(`Delete the role ${role.name}?`))
                  start(async () => setState(await deleteRoleAction(role.id)));
              }}
            >
              Delete role
            </button>
          )}
        </div>
      )}
    </form>
  );
}
