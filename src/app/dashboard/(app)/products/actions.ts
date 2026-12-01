"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import {
  addBlackout,
  deleteRule,
  removeBlackout,
  saveRule,
  updateDeparture,
} from "@/server/modules/catalog-admin/availability";
import {
  archiveProduct,
  createProduct,
  saveItinerary,
  saveOptions,
  savePhotos,
  savePickupPoints,
  savePrices,
  saveProductTranslation,
  setProductStatus,
  updateProductSettings,
} from "@/server/modules/catalog-admin/products";
import { deleteMedia, updateMediaAlt } from "@/server/modules/media/library";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

export type ProductSection =
  | "settings"
  | "texts"
  | "itinerary"
  | "prices"
  | "extras"
  | "pickups"
  | "photos"
  | "rule"
  | "deleteRule"
  | "blackout"
  | "removeBlackout"
  | "departure"
  | "publish"
  | "unpublish";

const DONE: Record<ProductSection, string> = {
  settings: "Settings saved.",
  texts: "Texts saved.",
  itinerary: "Itinerary saved.",
  prices: "Prices saved.",
  extras: "Extras saved.",
  pickups: "Pickup points saved.",
  photos: "Photos saved.",
  rule: "Schedule saved. Departures were updated.",
  deleteRule: "Schedule removed. Departures were updated.",
  blackout: "Date closed.",
  removeBlackout: "Date opened again.",
  departure: "Departure updated.",
  publish: "Published. It is now on the website in its published languages.",
  unpublish: "Unpublished. It is no longer on the website.",
};

/**
 * One entry point for the product editor's sections. Each service checks the permission itself
 * (product:edit, product:publish, availability:edit), validates with Zod and writes the audit log.
 */
export async function saveProductSectionAction(
  productId: string,
  section: ProductSection,
  payload: unknown,
  locale = "en",
): Promise<ActionState> {
  const { actor } = await requireStaff();
  let message = DONE[section];
  try {
    switch (section) {
      case "settings":
        await updateProductSettings(actor, productId, payload);
        break;
      case "texts":
        await saveProductTranslation(actor, productId, locale, payload);
        break;
      case "itinerary":
        await saveItinerary(actor, productId, locale, payload);
        break;
      case "prices":
        await savePrices(actor, productId, payload);
        break;
      case "extras":
        await saveOptions(actor, productId, locale, payload);
        break;
      case "pickups":
        await savePickupPoints(actor, productId, payload);
        break;
      case "photos":
        await savePhotos(actor, productId, payload);
        break;
      case "rule": {
        const r = await saveRule(actor, productId, payload);
        message = `Schedule saved. ${r.created} departure(s) added, ${r.removed} removed.`;
        break;
      }
      case "deleteRule":
        await deleteRule(actor, productId, String(payload));
        break;
      case "blackout":
        await addBlackout(actor, productId, payload);
        break;
      case "removeBlackout":
        await removeBlackout(actor, String(payload));
        break;
      case "departure": {
        const { id, ...rest } = payload as { id: string };
        await updateDeparture(actor, id, rest);
        break;
      }
      case "publish":
        await setProductStatus(actor, productId, "PUBLISHED");
        break;
      case "unpublish":
        await setProductStatus(actor, productId, "UNPUBLISHED");
        break;
      default:
        return { status: "error", message: "Unknown section." };
    }
  } catch (error) {
    return failure(error);
  }
  if (section !== "departure") refreshPublicContent();
  revalidatePath(`/dashboard/products/${productId}`);
  revalidatePath("/dashboard/products");
  return { status: "success", message };
}

export async function createProductAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  let id: string;
  try {
    ({ id } = await createProduct(actor, {
      type: form.get("type"),
      primaryDestinationId: form.get("primaryDestinationId"),
      title: form.get("title"),
    }));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/products");
  redirect(`/dashboard/products/${id}`);
}

export async function archiveProductAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await archiveProduct(actor, String(form.get("id") ?? ""));
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/products");
  redirect("/dashboard/products?archived=1");
}

export async function saveMediaAltAction(id: string, alt: Record<string, string>): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await updateMediaAlt(actor, id, alt);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/media");
  return { status: "success", message: "Descriptions saved." };
}

export async function deleteMediaAction(id: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await deleteMedia(actor, id);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/media");
  return { status: "success", message: "Image deleted." };
}

/** Dates closed for every product (public holidays, weather). */
export async function globalBlackoutAction(op: "add" | "remove", payload: unknown): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    if (op === "add") await addBlackout(actor, null, payload);
    else await removeBlackout(actor, String(payload));
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/availability");
  return {
    status: "success",
    message: op === "add" ? "Date closed for all products." : "Date opened again.",
  };
}
