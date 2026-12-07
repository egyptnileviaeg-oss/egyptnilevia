"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "../action-state";
import { requireStaff } from "@/server/modules/auth/session";
import { saveRedirect, setRedirect } from "@/server/modules/seo/overview";

export async function saveRedirectAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveRedirect(actor, { fromPath: form.get("fromPath"), toPath: form.get("toPath") });
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/seo/redirects");
  return { status: "success", message: "Redirect saved. It works at once." };
}

export async function redirectOpAction(id: string, op: "enable" | "disable" | "delete") {
  const { actor } = await requireStaff();
  await setRedirect(actor, id, op);
  revalidatePath("/dashboard/seo/redirects");
}
