"use server";

import { revalidatePath } from "next/cache";
import { isLocale } from "@/i18n/config";
import { getSession } from "@/server/modules/auth/session";
import { setFavorite } from "@/server/modules/public/forms";

export async function setFavoriteAction(locale: string, productId: string, saved: boolean): Promise<void> {
  const session = await getSession();
  if (!session || session.user.kind !== "CUSTOMER" || typeof productId !== "string" || productId.length > 32)
    return;
  await setFavorite(session.user.id, productId, saved === true);
  if (isLocale(locale)) revalidatePath(`/${locale}/saved`);
}
