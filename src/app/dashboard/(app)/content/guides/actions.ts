"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import {
  createGuide,
  deleteGuide,
  saveGuideGallery,
  saveGuideSettings,
  saveGuideText,
  setGuideLanguageStatus,
  setGuideStatus,
} from "@/server/modules/cms/guides";
import { failure, type ActionState } from "../../action-state";
import { refreshPublicContent } from "../../public-cache";

const done = (id: string, message: string): ActionState => {
  refreshPublicContent();
  revalidatePath(`/dashboard/content/guides/${id}`);
  revalidatePath("/dashboard/content/guides");
  return { status: "success", message };
};

export async function createGuideAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  let id: string;
  try {
    id = await createGuide(actor, {
      destinationId: String(form.get("destinationId") ?? ""),
      locale: String(form.get("locale") ?? "en"),
      featured: form.get("featured") === "on",
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/content/guides");
  redirect(`/dashboard/content/guides/${id}`);
}

export async function saveGuideTextAction(id: string, locale: string, payload: unknown, publish?: boolean): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveGuideText(actor, id, locale, payload);
    if (publish !== undefined) await setGuideLanguageStatus(actor, id, locale, publish);
  } catch (error) {
    return failure(error);
  }
  return done(id, publish === true ? "Saved and published." : publish === false ? "Saved as draft (not public in this language)." : "Saved.");
}

export async function saveGuideSettingsAction(id: string, payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveGuideSettings(actor, id, payload);
  } catch (error) {
    return failure(error);
  }
  return done(id, "Settings saved.");
}

export async function saveGuideGalleryAction(id: string, payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await saveGuideGallery(actor, id, payload);
  } catch (error) {
    return failure(error);
  }
  return done(id, "Photos saved.");
}

export async function guideStatusAction(id: string, op: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    if (op === "publish") await setGuideStatus(actor, id, "PUBLISHED");
    else if (op === "unpublish") await setGuideStatus(actor, id, "UNPUBLISHED");
    else if (op === "archive") await setGuideStatus(actor, id, "ARCHIVED");
    else if (op === "restore") await setGuideStatus(actor, id, "DRAFT");
    else if (op === "delete") {
      await deleteGuide(actor, id);
      refreshPublicContent();
      revalidatePath("/dashboard/content/guides");
      return { status: "success", message: "Guide deleted. The destination, tours and photos are untouched." };
    } else return { status: "error", message: "Unknown action." };
  } catch (error) {
    return failure(error);
  }
  const msg: Record<string, string> = {
    publish: "Guide published (each language still needs its own Publish).",
    unpublish: "Guide hidden in every language.",
    archive: "Guide archived.",
    restore: "Guide restored as a draft.",
  };
  return done(id, msg[op]!);
}
