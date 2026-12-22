"use server";

import { revalidatePath } from "next/cache";
import { saveRetention } from "@/server/modules/analytics/retention";
import { requireStaff } from "@/server/modules/auth/session";
import { failure, type ActionState } from "../action-state";

export async function saveRetentionAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveRetention(actor, Number(form.get("months")));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/website-analytics");
  return { status: "success", message: "Saved." };
}
