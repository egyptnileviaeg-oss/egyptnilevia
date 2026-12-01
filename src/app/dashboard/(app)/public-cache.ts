import "server-only";
import { updateTag } from "next/cache";
import { CONTENT_TAG } from "@/server/modules/public";

/** After a dashboard change to public content, the website shows it on the next request (D-034). */
export function refreshPublicContent() {
  updateTag(CONTENT_TAG);
}
