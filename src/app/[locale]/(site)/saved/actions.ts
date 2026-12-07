"use server";

import { revalidatePath } from "next/cache";
import { isLocale } from "@/i18n/config";
import { getSession } from "@/server/modules/auth/session";
import { setFavorite } from "@/server/modules/public/forms";

/** Saves or removes an experience for the signed-in customer. Returns "signin" for visitors. */
export async function setFavoriteAction(locale: string, productId: string, saved: boolean): Promise<"ok" | "signin"> {
  const session = await getSession();
  if (!session || session.user.kind !== "CUSTOMER") return "signin";
  if (typeof productId !== "string" || productId.length > 32) return "ok";
  await setFavorite(session.user.id, productId, saved === true);
  if (isLocale(locale)) revalidatePath(`/${locale}/saved`);
  return "ok";
}
