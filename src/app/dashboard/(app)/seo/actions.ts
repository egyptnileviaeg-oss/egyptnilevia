"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "../action-state";
import { requireStaff } from "@/server/modules/auth/session";
import { saveRedirect, setRedirect } from "@/server/modules/seo/overview";
import { saveSeoSettings } from "@/server/modules/seo/settings";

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

export async function saveSeoSettingsAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  const s = (k: string) => String(form.get(k) ?? "");
  try {
    await saveSeoSettings(actor, {
      entityType: s("entityType"),
      entityId: s("entityId"),
      locale: s("locale"),
      title: s("title"),
      description: s("description"),
      focusKeyword: s("focusKeyword"),
      secondaryKeywords: s("secondaryKeywords"),
      ogTitle: s("ogTitle"),
      ogDescription: s("ogDescription"),
      canonicalUrl: s("canonicalUrl"),
      noindex: form.get("noindex") === "on",
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/seo", "layout");
  return { status: "success", message: "Search settings saved. The page uses them at once." };
}
