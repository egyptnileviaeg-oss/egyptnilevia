"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import { slugAvailability } from "@/server/modules/content/slugs";
import { translateInto, translateLooseFields, translationOverview } from "@/server/modules/translate/entities";
import { failure } from "./action-state";
import { refreshPublicContent } from "./public-cache";

/** Is this web address free in this language? (live check under the "Web address" field, D-070) */
export async function checkSlugAction(kind: string, locale: string, slug: string, exceptId: string | null) {
  await requireStaff();
  try {
    return await slugAvailability(kind, locale, String(slug).slice(0, 200), exceptId);
  } catch {
    return { valid: false, available: false, suggestion: "" };
  }
}

export async function translationOverviewAction(kind: string, id: string) {
  const { actor } = await requireStaff();
  return translationOverview(actor, kind, id);
}

export type TranslateResult =
  | { status: "done"; check: string[] }
  | { status: "confirm" }
  | { status: "error"; message: string };

/** Translates the saved English text into one language and saves it for review. */
export async function translateIntoAction(
  kind: string,
  id: string,
  locale: string,
  overwrite: boolean,
  path: string,
): Promise<TranslateResult> {
  const { actor } = await requireStaff();
  try {
    const r = await translateInto(actor, kind, id, locale, overwrite);
    if (r.needsConfirm) return { status: "confirm" };
    refreshPublicContent();
    if (path.startsWith("/dashboard/")) revalidatePath(path);
    return { status: "done", check: r.check };
  } catch (e) {
    const f = failure(e);
    return { status: "error", message: f.status === "error" ? f.message : "Translation failed." };
  }
}

/** Translates the English fields of a form that holds every language (FAQs and other collections). */
export async function translateFieldsAction(fields: Record<string, string>, locale: string, context: string) {
  const { actor } = await requireStaff();
  try {
    const r = await translateLooseFields(actor, fields, locale, context);
    return { status: "done" as const, texts: r.texts, check: r.check };
  } catch (e) {
    const f = failure(e);
    return { status: "error" as const, message: f.status === "error" ? f.message : "Translation failed." };
  }
}
