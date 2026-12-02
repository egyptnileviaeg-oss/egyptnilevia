"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import {
  createArticle,
  createLegalPage,
  deleteArticle,
  saveArticleSettings,
  saveArticleText,
  savePageSettings,
  savePageText,
  setArticleStatus,
} from "@/server/modules/cms/documents";
import { failure, type ActionState } from "../action-state";
import { refreshPublicContent } from "../public-cache";

type Actor = Awaited<ReturnType<typeof requireStaff>>["actor"];
async function run(fn: (a: Actor) => Promise<unknown>, path: string, message: string): Promise<ActionState> {
  const { actor } = await requireStaff();
  try {
    await fn(actor);
  } catch (error) {
    return failure(error);
  }
  refreshPublicContent();
  revalidatePath(path);
  return { status: "success", message };
}

export async function saveDocTextAction(
  kind: "page" | "article",
  id: string,
  locale: string,
  payload: unknown,
) {
  const path = `/dashboard/content/${kind}s/${id}`;
  return run(
    (a) => (kind === "page" ? savePageText(a, id, locale, payload) : saveArticleText(a, id, locale, payload)),
    path,
    "Text saved.",
  );
}
export async function savePageSettingsAction(id: string, payload: unknown) {
  return run(
    (a) => savePageSettings(a, id, payload),
    `/dashboard/content/pages/${id}`,
    "Page settings saved.",
  );
}
export async function saveArticleSettingsAction(id: string, payload: unknown) {
  return run(
    (a) => saveArticleSettings(a, id, payload),
    `/dashboard/content/articles/${id}`,
    "Settings saved.",
  );
}
export async function articleStatusAction(
  id: string,
  action: "publish" | "schedule" | "unpublish",
  publishAt?: string,
) {
  const done = { publish: "Published.", schedule: "Scheduled.", unpublish: "Taken offline." };
  return run(
    (a) => setArticleStatus(a, id, { action, publishAt }),
    `/dashboard/content/articles/${id}`,
    done[action],
  );
}
export async function deleteArticleAction(id: string): Promise<ActionState> {
  const r = await run((a) => deleteArticle(a, id), "/dashboard/content/articles", "Deleted.");
  if (r.status === "success") redirect("/dashboard/content/articles");
  return r;
}
export async function createArticleAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  let id: string;
  try {
    id = await createArticle(actor, { title: form.get("title"), categoryId: form.get("categoryId") });
  } catch (error) {
    return failure(error);
  }
  redirect(`/dashboard/content/articles/${id}`);
}
export async function createLegalPageAction(_: ActionState, form: FormData): Promise<ActionState> {
  const { actor } = await requireStaff();
  let id: string;
  try {
    id = await createLegalPage(actor, { title: form.get("title") });
  } catch (error) {
    return failure(error);
  }
  redirect(`/dashboard/content/pages/${id}`);
}

/** Row menu on the articles list (bound to the article id). */
export async function articleRowAction(id: string, op: string): Promise<ActionState> {
  if (op === "publish" || op === "unpublish")
    return run(
      (a) => setArticleStatus(a, id, { action: op }),
      "/dashboard/content/articles",
      op === "publish" ? "Published." : "Taken offline.",
    );
  if (op === "delete") return run((a) => deleteArticle(a, id), "/dashboard/content/articles", "Deleted.");
  return { status: "error", message: "Unknown action." };
}
