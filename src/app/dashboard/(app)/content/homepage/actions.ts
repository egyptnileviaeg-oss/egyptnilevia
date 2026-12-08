"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/server/modules/auth/session";
import {
  addHomepageSection,
  moveHomepageSection,
  removeHomepageSection,
  saveHomepageSection,
} from "@/server/modules/cms/homepage";
import { saveLogos } from "@/server/modules/cms/brand";
import { savePageHeroes } from "@/server/modules/cms/page-heroes";
import { failure, type ActionState } from "../../action-state";
import { refreshPublicContent } from "../../public-cache";

async function run(
  fn: (actor: Awaited<ReturnType<typeof requireStaff>>["actor"]) => Promise<unknown>,
  message: string,
): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await fn(actor);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath("/dashboard/content/homepage");
  return { status: "success", message };
}

export async function saveSectionAction(id: string, payload: unknown) {
  return run((a) => saveHomepageSection(a, id, payload), "Section saved. The homepage shows it now.");
}
export async function moveSectionAction(id: string, direction: "up" | "down") {
  return run((a) => moveHomepageSection(a, id, direction), "Order changed.");
}
export async function addSectionAction(type: string) {
  return run((a) => addHomepageSection(a, type), "Section added, hidden until you show it.");
}
export async function removeSectionAction(id: string) {
  return run((a) => removeHomepageSection(a, id), "Section removed.");
}
export async function saveLogosAction(payload: unknown) {
  return run((a) => saveLogos(a, payload), "Logos saved. The website shows them now.");
}
export async function savePageHeroesAction(payload: unknown) {
  return run((a) => savePageHeroes(a, payload), "Banner photos saved. The website shows them now.");
}
