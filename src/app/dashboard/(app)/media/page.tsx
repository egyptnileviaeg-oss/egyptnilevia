import type { Metadata } from "next";
import { env } from "@/server/env";
import { requireStaff } from "@/server/modules/auth/session";
import { listMedia } from "@/server/modules/media/library";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { PageHeader, Pager, SearchForm, str } from "../ui";
import { MediaCard } from "./MediaCard";
import { Uploader } from "./Uploader";

export const metadata: Metadata = { title: "Media library" };

export default async function MediaPage({ searchParams }: PageProps<"/dashboard/media">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "media:view")) return <NoAccess />;
  const sp = await searchParams;
  const q = str(sp.q);
  const list = await listMedia(actor, { q, page: Number(sp.page) || 1 });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Media library"
        description={`${list.total} photo${list.total === 1 ? "" : "s"}. Photos used on the website cannot be deleted.`}
      />
      {hasPermission(actor.permissions, "media:create") && <Uploader maxMb={env().MEDIA_MAX_UPLOAD_MB} />}
      <SearchForm action="/dashboard/media" value={q} label="Search by file name" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {list.rows.map((m) => (
          <MediaCard
            key={m.id}
            m={m}
            canEdit={hasPermission(actor.permissions, "media:edit")}
            canDelete={hasPermission(actor.permissions, "media:delete")}
          />
        ))}
      </ul>
      {list.rows.length === 0 && <p className="text-grey-500">{q ? "No photos match." : "No photos yet."}</p>}
      <Pager base="/dashboard/media" page={list.page} pages={list.pages} params={{ q }} />
    </div>
  );
}
