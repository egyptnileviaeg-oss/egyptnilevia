"use client";

import { useState } from "react";
import type { ActionState } from "../../action-state";
import { hintText, Message, primaryButton, smallButton } from "../../form-bits";

export type Column = {
  name: string;
  label: string;
  kind?: "text" | "number" | "select" | "checkbox" | "textarea" | "date" | "time" | "money";
  options?: { value: string; label: string }[];
  width?: string;
  max?: number;
  dir?: "rtl" | "ltr";
};

type Row = Record<string, string | number | boolean> & { _key: string };

let seq = 0;
const key = () => `r${++seq}`;

/**
 * A small table editor: travellers' data never passes through here, only product set-up.
 * Rows are kept in order; Save sends them all and the server replaces the stored list.
 */
export function RowsEditor({
  caption,
  columns,
  initial,
  blank,
  addLabel,
  emptyText,
  canEdit,
  pending,
  state,
  onSave,
  saveLabel = "Save",
  lockRow,
}: {
  caption: string;
  columns: Column[];
  initial: Record<string, string | number | boolean>[];
  blank: Record<string, string | number | boolean>;
  addLabel: string;
  emptyText: string;
  canEdit: boolean;
  pending: boolean;
  state: ActionState;
  onSave: (rows: Record<string, string | number | boolean>[]) => void;
  saveLabel?: string;
  lockRow?: (row: Record<string, string | number | boolean>) => string | null;
}) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((r) => ({ ...r, _key: key() })));
  const set = (k: string, name: string, value: string | boolean) =>
    setRows((rs) => rs.map((r) => (r._key === k ? { ...r, [name]: value } : r)));
  const move = (i: number, d: number) =>
    setRows((rs) => {
      const next = [...rs];
      const [r] = next.splice(i, 1);
      next.splice(i + d, 0, r);
      return next;
    });
  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-x-auto rounded-xl border border-grey-200 bg-white shadow-card">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-2 py-2 text-start font-medium">#</th>
              {columns.map((c) => (
                <th key={c.name} className="px-2 py-2 text-start font-medium">
                  {c.label}
                </th>
              ))}
              {canEdit && <th className="px-2 py-2 text-start font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {rows.map((r, i) => {
              const lock = lockRow?.(r) ?? null;
              return (
                <tr key={r._key} className="align-top">
                  <td className="px-2 py-2 text-grey-500 tabular-nums">{i + 1}</td>
                  {columns.map((c) => {
                    const label = `${c.label}, row ${i + 1}`;
                    const common = { "aria-label": label, disabled: !canEdit, dir: c.dir };
                    const v = r[c.name];
                    return (
                      <td key={c.name} className={`px-2 py-2 ${c.width ?? ""}`}>
                        {c.kind === "select" ? (
                          <select
                            {...common}
                            value={String(v ?? "")}
                            onChange={(e) => set(r._key, c.name, e.target.value)}
                            className="h-9 w-full rounded-md border border-grey-300 bg-white px-2"
                          >
                            {c.options!.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        ) : c.kind === "checkbox" ? (
                          <input
                            type="checkbox"
                            {...common}
                            checked={Boolean(v)}
                            onChange={(e) => set(r._key, c.name, e.target.checked)}
                            className="mt-2.5"
                          />
                        ) : c.kind === "textarea" ? (
                          <textarea
                            {...common}
                            value={String(v ?? "")}
                            maxLength={c.max}
                            rows={2}
                            onChange={(e) => set(r._key, c.name, e.target.value)}
                            className="w-full rounded-md border border-grey-300 p-2"
                          />
                        ) : (
                          <input
                            {...common}
                            type={c.kind === "money" ? "text" : (c.kind ?? "text")}
                            inputMode={c.kind === "money" ? "decimal" : undefined}
                            value={String(v ?? "")}
                            maxLength={c.max}
                            onChange={(e) => set(r._key, c.name, e.target.value)}
                            className="h-9 w-full rounded-md border border-grey-300 px-2"
                          />
                        )}
                      </td>
                    );
                  })}
                  {canEdit && (
                    <td className="px-2 py-2 whitespace-nowrap">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className={smallButton}
                          disabled={i === 0}
                          onClick={() => move(i, -1)}
                          aria-label={`Move row ${i + 1} up`}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className={smallButton}
                          disabled={i === rows.length - 1}
                          onClick={() => move(i, 1)}
                          aria-label={`Move row ${i + 1} down`}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className={smallButton}
                          disabled={!!lock}
                          title={lock ?? undefined}
                          onClick={() => setRows((rs) => rs.filter((x) => x._key !== r._key))}
                          aria-label={`Remove row ${i + 1}`}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className={`p-4 ${hintText}`}>{emptyText}</p>}
      </div>
      <Message state={state} />
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={smallButton}
            onClick={() => setRows((rs) => [...rs, { ...blank, _key: key() }])}
          >
            {addLabel}
          </button>
          <button
            type="button"
            className={primaryButton}
            disabled={pending}
            onClick={() =>
              onSave(rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "_key"))))
            }
          >
            {pending ? "Saving…" : saveLabel}
          </button>
        </div>
      )}
    </div>
  );
}
