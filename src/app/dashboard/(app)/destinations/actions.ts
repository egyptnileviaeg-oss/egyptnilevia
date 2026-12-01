"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import {
  archiveDestination,
  createDestination,
  deleteCategory,
  saveCategory,
  saveDestinationSettings,
  saveDestinationText,
  setDestinationStatus,
} from "@/server/modules/catalog-admin/destinations";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

export type DestinationSection = "text" | "settings" | "publish" | "unpublish";

export async function saveDestinationAction(
  id: string,
  section: DestinationSection,
  payload: unknown,
  locale = "en",
): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    if (section === "text") await saveDestinationText(actor, id, locale, payload);
    else if (section === "settings") await saveDestinationSettings(actor, id, payload);
    else await setDestinationStatus(actor, id, section === "publish" ? "PUBLISHED" : "UNPUBLISHED");
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath(`/dashboard/destinations/${id}`);
  revalidatePath("/dashboard/destinations");
  const done = {
    text: "Texts saved.",
    settings: "Settings saved.",
    publish: "Published.",
    unpublish: "Unpublished.",
  };
  return { status: "success", message: done[section] };
}

export async function createDestinationAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  let id: string;
  try {
    ({ id } = await createDestination(actor, { name: form.get("name"), key: form.get("key") ?? "" }));
  } catch (error) {
    return failure(error);
  }
  redirect(`/dashboard/destinations/${id}`);
}

export async function archiveDestinationAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await archiveDestination(actor, String(form.get("id") ?? ""));
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/destinations");
  redirect("/dashboard/destinations");
}

export async function saveCategoryAction(payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveCategory(actor, payload);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/categories");
  return { status: "success", message: "Category saved." };
}

export async function deleteCategoryAction(id: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await deleteCategory(actor, id);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/categories");
  return { status: "success", message: "Category deleted." };
}
