"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import { deleteMedia } from "@/server/modules/media/library";
import {
  deleteFolder,
  editImage,
  emptyTrash,
  restoreMedia,
  saveFolder,
  setFocalPoint,
  trashMedia,
  updateMediaMeta,
} from "@/server/modules/media/manage";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

type Actor = Awaited<ReturnType<typeof requireStaff>>["actor"];
async function run(fn: (a: Actor) => Promise<unknown>, message: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await fn(actor);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/media", "layout");
  return { status: "success", message };
}

export const saveFolderAction = async (id: string | null, name: string) =>
  run((a) => saveFolder(a, id, name), "Folder saved.");
export const deleteFolderAction = async (id: string) => run((a) => deleteFolder(a, id), "Folder deleted.");
export const saveMetaAction = async (id: string, payload: unknown) =>
  run((a) => updateMediaMeta(a, id, payload), "Saved.");
export const editImageAction = async (id: string, payload: unknown) =>
  run((a) => editImage(a, id, payload), "Photo updated.");
export const focalAction = async (id: string, payload: unknown) =>
  run((a) => setFocalPoint(a, id, payload), "Focal point saved.");
export const trashAction = async (id: string) => run((a) => trashMedia(a, id), "Moved to the Trash.");
export const restoreAction = async (id: string) => run((a) => restoreMedia(a, id), "Restored.");
export const purgeAction = async (id: string) => run((a) => deleteMedia(a, id), "Deleted for good.");
export const emptyTrashAction = async () => run((a) => emptyTrash(a), "Trash emptied.");
