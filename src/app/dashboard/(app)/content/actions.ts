"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import {
  deleteCollectionItem,
  moveCollectionItem,
  saveCollectionItem,
} from "@/server/modules/cms/collections";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

export async function saveItemAction(
  name: string,
  id: string | null,
  payload: unknown,
  path: string,
): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveCollectionItem(actor, name, id, payload);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath(path);
  return { status: "success", message: "Saved." };
}

export async function deleteItemAction(name: string, id: string, path: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await deleteCollectionItem(actor, name, id);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath(path);
  return { status: "success", message: "Deleted." };
}

export async function moveItemAction(
  name: string,
  id: string,
  direction: "up" | "down",
  path: string,
): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await moveCollectionItem(actor, name, id, direction);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath(path);
  return { status: "success", message: direction === "up" ? "Moved earlier." : "Moved later." };
}
