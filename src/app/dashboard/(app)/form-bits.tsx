import type { ActionState } from "./action-state";

/** Plain form styling shared by dashboard client forms (English-only dashboard, D-033). */
export const inputClass = "h-10 rounded-lg border border-grey-300 bg-white px-3 text-sm";
export const areaClass = "rounded-lg border border-grey-300 bg-white p-2.5 text-sm";
export const labelText = "text-sm font-medium text-admin-900";
export const hintText = "text-sm text-[#5a6b80]";
export const primaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-b from-admin-royal to-admin-900 px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgb(6_27_53/0.2),inset_0_1px_0_rgb(255_255_255/0.12)] hover:-translate-y-px hover:shadow-lift active:translate-y-0 disabled:translate-y-0 disabled:opacity-60 disabled:shadow-none";
export const secondaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-grey-300 bg-white px-4 py-2 text-sm font-medium text-admin-900 shadow-card hover:border-admin-royal/40 hover:bg-admin-soft active:bg-admin-sky disabled:opacity-60";
export const dangerButton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-danger-600/40 bg-white px-3 py-1.5 text-sm font-medium text-danger-600 hover:border-danger-600 hover:bg-danger-600 hover:text-white disabled:opacity-60";
export const smallButton =
  "inline-flex items-center gap-1 rounded-lg border border-grey-300 bg-white px-2.5 py-1 text-sm hover:border-admin-royal/40 hover:bg-admin-soft disabled:opacity-50";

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
