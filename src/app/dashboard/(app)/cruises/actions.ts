"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import { saveCruise } from "@/server/modules/catalog-admin/cruises";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

export async function saveCruiseAction(code: string, payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveCruise(actor, code, payload);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/cruises");
  return { status: "success", message: "Saved. The cruise page shows the changes now." };
}
