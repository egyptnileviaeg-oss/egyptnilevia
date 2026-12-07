"use server";

import { headers } from "next/headers";
import { isLocale } from "@/i18n/config";
import {
  startPayPal,
  submitManualPayment,
  type ManualError,
  type StartError,
} from "@/server/modules/payments";

/** Pay page actions. Amounts are decided on the server; the form only says deposit or balance. */
export type PayActionState =
  | { status: "idle" }
  | { status: "redirect"; url: string }
  | { status: "sent" }
  | { status: "error"; error: ManualError | StartError };

export async function payPalAction(_: PayActionState, form: FormData): Promise<PayActionState> {
  const locale = String(form.get("locale") ?? "");
  const choice = form.get("choice") === "deposit" ? "deposit" : "balance";
  const result = await startPayPal(
    String(form.get("reference") ?? ""),
    form.get("k"),
    choice,
    isLocale(locale) ? locale : "en",
    await headers(),
    form.get("via") === "card" ? "card" : "paypal",
  );
  return result.ok ? { status: "redirect", url: result.url } : { status: "error", error: result.error };
}

export async function manualPaymentAction(_: PayActionState, form: FormData): Promise<PayActionState> {
  const proof = form.get("proof");
  const result = await submitManualPayment(
    String(form.get("reference") ?? ""),
    form.get("k"),
    {
      method: form.get("method"),
      choice: form.get("choice") === "deposit" ? "deposit" : "balance",
      customerReference: String(form.get("customerReference") ?? ""),
    },
    proof instanceof File ? proof : null,
    await headers(),
  );
  return result.ok ? { status: "sent" } : { status: "error", error: result.error };
}
