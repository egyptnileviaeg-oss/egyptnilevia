"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import { importTranslations } from "@/server/modules/cms/translation-io";
import { failure, type ActionState } from "../../action-state";
import { refreshPublicContent } from "../../public-cache";

export async function importTranslationsAction(locale: string, csv: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    const r = await importTranslations(actor, locale, csv);
    refreshPublicContent();
    revalidatePath("/dashboard/settings/translations");
    const notes = [
      r.incomplete ? `${r.incomplete} partly translated texts were skipped` : "",
      r.missingRows ? `${r.missingRows} tours have no page in this language yet and were skipped` : "",
    ].filter(Boolean);
    return {
      status: "success",
      message: `Imported: ${r.products} tours and excursions, ${r.stops} itinerary stops updated.${notes.length ? ` ${notes.join("; ")}.` : ""}`,
    };
  } catch (error) {
    return failure(error);
  }
}
