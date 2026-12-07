"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import {
  recordPayment,
  refundPayment,
  saveBankAccounts,
  savePaymentMethod,
  setRequirePrepayment,
  verifyPayment,
} from "@/server/modules/payments";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

const refresh = (bookingId?: string) => {
  revalidatePath("/dashboard/payments", "layout");
  if (bookingId) revalidatePath(`/dashboard/bookings/${bookingId}`);
};

export async function verifyPaymentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const decision = form.get("decision") === "reject" ? "reject" : "approve";
  try {
    const r = await verifyPayment(actor, String(form.get("id")), {
      decision,
      reason: String(form.get("reason") ?? ""),
    });
    refresh(r.bookingId);
    return {
      status: "success",
      message:
        decision === "approve"
          ? `Payment approved.${r.confirmed ? " The booking is now confirmed." : ""} The traveller has been emailed.`
          : "Payment rejected. The traveller has been emailed with your note.",
    };
  } catch (e) {
    return failure(e);
  }
}

export async function recordPaymentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const bookingId = String(form.get("bookingId"));
  try {
    await recordPayment(actor, bookingId, {
      method: form.get("method"),
      amount: String(form.get("amount") ?? ""),
      paidOn: String(form.get("paidOn") ?? ""),
      customerReference: String(form.get("customerReference") ?? ""),
    });
    refresh(bookingId);
    return { status: "success", message: "Payment recorded. The traveller has been emailed." };
  } catch (e) {
    return failure(e);
  }
}

export async function refundPaymentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    const r = await refundPayment(actor, String(form.get("id")), {
      amount: String(form.get("amount") ?? ""),
      reason: String(form.get("reason") ?? ""),
      sent: form.get("sent") === "on",
    });
    refresh(String(form.get("bookingId") ?? "") || undefined);
    return {
      status: "success",
      message:
        r.status === "COMPLETED"
          ? "Refund recorded. The traveller has been emailed."
          : "PayPal is processing the refund; it updates here when PayPal confirms it.",
    };
  } catch (e) {
    return failure(e);
  }
}

export async function savePaymentMethodAction(code: string, payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await savePaymentMethod(actor, code, payload);
  } catch (e) {
    return failure(e);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/settings/payments");
  return { status: "success", message: "Saved. The website shows the change now." };
}

export async function setPrepaymentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const value = form.get("value") === "on";
  try {
    await setRequirePrepayment(actor, value);
  } catch (e) {
    return failure(e);
  }
  revalidatePath("/dashboard/settings/payments");
  return {
    status: "success",
    message: value
      ? "Saved. New bookings now wait for payment before they are confirmed."
      : "Saved. New bookings are confirmed without waiting for payment.",
  };
}

export async function saveBankAccountsAction(payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveBankAccounts(actor, payload);
  } catch (e) {
    return failure(e);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/settings/payments");
  return { status: "success", message: "Bank accounts saved. Checkout shows them now." };
}
