"use server";

import { revalidatePath } from "next/cache";
import { saveGeneralSettings, SettingsError } from "@/server/modules/admin/settings";
import { requireStaff } from "@/server/modules/auth/session";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

export async function saveSettingsAction(payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveGeneralSettings(actor, payload);
  } catch (error) {
    if (error instanceof SettingsError) return { status: "error", message: error.message };
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/settings");
  return { status: "success", message: "Settings saved. The website shows the new details now." };
}
