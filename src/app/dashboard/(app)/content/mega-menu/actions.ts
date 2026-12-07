"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import { saveMegaMenu } from "@/server/modules/cms/mega-menu";
import { failure, type ActionState } from "../../action-state";
import { refreshPublicContent } from "../../public-cache";

export async function saveMegaMenuAction(payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveMegaMenu(actor, payload);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/content/mega-menu");
  return { status: "success", message: "Saved. The website menu shows the new selection now." };
}
