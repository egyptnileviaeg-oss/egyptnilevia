import { requireStaff } from "@/server/modules/auth/session";
import { getCollection, type CollectionName } from "@/server/modules/cms/collections";
import { listPickerMedia } from "@/server/modules/media/library";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { PageHeader } from "../ui";
import { CollectionEditor } from "./CollectionEditor";

export async function CollectionPage({ name, path }: { name: CollectionName; path: string }) {
  const { actor } = await requireStaff();
  const area = name === "banners" ? "marketing:view" : "content:view";
  if (!hasPermission(actor.permissions, area)) return <NoAccess />;
  const view = await getCollection(actor, name);
  const needs = new Set([...view.fields, ...view.localized].map((f) => f.type));
  const [images, videos] = await Promise.all([
    needs.has("image") || needs.has("gallery") ? listPickerMedia(actor, "IMAGE") : [],
    needs.has("video") || needs.has("videos") ? listPickerMedia(actor, "VIDEO") : [],
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={view.title} description={view.description} />
      <CollectionEditor view={view} media={{ images, videos }} path={path} />
    </div>
  );
}
