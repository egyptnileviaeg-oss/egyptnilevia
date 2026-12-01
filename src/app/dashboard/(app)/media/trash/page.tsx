import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { listMedia } from "@/server/modules/media/library";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { PageHeader, Pager } from "../../ui";
import { MediaCard } from "../MediaCard";
import { EmptyTrash } from "./EmptyTrash";

export const metadata: Metadata = { title: "Trash" };

export default async function TrashPage({ searchParams }: PageProps<"/dashboard/media/trash">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "media:delete")) return <NoAccess />;
  const page = Number((await searchParams).page) || 1;
  const [images, videos] = await Promise.all([
    listMedia(actor, { trash: true, page }),
    listMedia(actor, { trash: true, kind: "VIDEO" }),
  ]);
  const total = images.total + videos.total;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Trash"
        description="Files moved to the Trash stay here until you restore them or delete them for good."
        actions={total > 0 ? <EmptyTrash /> : undefined}
      />
      {total === 0 && <p className="text-grey-500">The Trash is empty.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {videos.rows.map((m) => (
          <MediaCard key={m.id} m={m} canEdit={false} canDelete trash video />
        ))}
        {images.rows.map((m) => (
          <MediaCard key={m.id} m={m} canEdit={false} canDelete trash />
        ))}
      </ul>
      <Pager base="/dashboard/media/trash" page={images.page} pages={images.pages} params={{}} />
    </div>
  );
}
