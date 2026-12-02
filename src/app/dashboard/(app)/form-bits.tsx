import type { ActionState } from "./action-state";

/** Plain form styling shared by dashboard client forms (English-only dashboard, D-033). */
export const inputClass = "h-10 rounded-md border border-grey-300 bg-white px-3 text-sm";
export const areaClass = "rounded-md border border-grey-300 bg-white p-2.5 text-sm";
export const labelText = "text-sm font-medium text-admin-900";
export const hintText = "text-sm text-grey-500";
export const primaryButton =
  "rounded-md bg-admin-900 px-4 py-2 text-sm font-medium text-white hover:bg-admin-800 disabled:opacity-60";
export const secondaryButton =
  "rounded-md border border-admin-900 px-4 py-2 text-sm font-medium text-admin-900 hover:bg-grey-50 disabled:opacity-60";
export const dangerButton =
  "rounded-md border border-danger-600 px-3 py-1.5 text-sm text-danger-600 hover:bg-danger-50 disabled:opacity-60";
export const smallButton =
  "rounded-md border border-grey-300 px-2.5 py-1 text-sm hover:bg-grey-50 disabled:opacity-50";

export function Message({ state }: { state: ActionState }) {
  if (state.status === "idle") return null;
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={state.status === "error" ? "text-sm text-danger-600" : "text-sm text-success-600"}
    >
      {state.message}
    </p>
  );
}
