"use server";

import { revalidatePath } from "next/cache";
import { moderateReview, ReviewModerationError } from "@/server/modules/admin/reviews";
import { saveCustomerNotes } from "@/server/modules/admin/customers";
import { requireStaff } from "@/server/modules/auth/session";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

export async function saveCustomerNotesAction(id: string, notes: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveCustomerNotes(actor, id, notes);
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/dashboard/customers/${id}`);
  return { status: "success", message: "Notes saved." };
}

export async function moderateReviewAction(id: string, status: string, reason = ""): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await moderateReview(actor, id, { status, reason });
  } catch (error) {
    if (error instanceof ReviewModerationError) return { status: "error", message: error.message };
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/reviews");
  const done: Record<string, string> = {
    APPROVED: "Review published.",
    REJECTED: "Review rejected.",
    HIDDEN: "Review hidden from the website.",
  };
  return { status: "success", message: done[status] ?? "Saved." };
}
