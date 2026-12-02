"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import {
  archiveDestination,
  createDestination,
  deleteCategory,
  moveDestination,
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

/** Row menu actions for one destination (bound to its id on the list page). */
export async function destinationRowAction(id: string, op: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    if (op === "publish" || op === "unpublish")
      await setDestinationStatus(actor, id, op === "publish" ? "PUBLISHED" : "UNPUBLISHED");
    else if (op === "up" || op === "down") await moveDestination(actor, id, op);
    else if (op === "archive") await archiveDestination(actor, id);
    else return { status: "error", message: "Unknown action." };
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/destinations");
  const done: Record<string, string> = {
    publish: "Published.",
    unpublish: "Unpublished.",
    up: "Moved earlier.",
    down: "Moved later.",
    archive: "Archived.",
  };
  return { status: "success", message: done[op]! };
}
