import type { Metadata } from "next";
import Link from "next/link";
import { env } from "@/server/env";
import { requireStaff } from "@/server/modules/auth/session";
import { listMedia } from "@/server/modules/media/library";
import { listFolders } from "@/server/modules/media/manage";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { card, inlineLink, PageHeader, Pager, SearchForm, secondaryLink, str } from "../ui";
import { Folders } from "./Folders";
import { MediaCard } from "./MediaCard";
import { Uploader } from "./Uploader";

export const metadata: Metadata = { title: "Media library" };

export default async function MediaPage({ searchParams }: PageProps<"/dashboard/media">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "media:view")) return <NoAccess />;
  const sp = await searchParams;
  const q = str(sp.q);
  const folder = str(sp.folder);
  const tag = str(sp.tag);
  const [list, folders] = await Promise.all([
    listMedia(actor, { q, page: Number(sp.page) || 1, folderId: folder, tag }),
    listFolders(actor),
  ]);
  const can = (p: "media:edit" | "media:delete" | "media:create") => hasPermission(actor.permissions, p);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Media library"
        description={`${list.total} photo${list.total === 1 ? "" : "s"}. Photos used on the website cannot be moved to the Trash. Tour photos can also be uploaded straight from each tour's Photos tab.`}
        actions={
          <>
            <Link href="/dashboard/media/videos" className={secondaryLink}>
              Videos
            </Link>
            {can("media:delete") && (
              <Link href="/dashboard/media/trash" className={secondaryLink}>
                Trash
              </Link>
            )}
          </>
        }
      />
      {can("media:create") && (
        <section aria-labelledby="upload-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
          <h2 id="upload-h" className="text-base font-semibold text-admin-900">
            Upload photos
          </h2>
          <Uploader
            maxMb={env().MEDIA_MAX_UPLOAD_MB}
            folderId={folder && folder !== "none" ? folder : undefined}
          />
        </section>
      )}
      <section aria-labelledby="browse-h" className={`${card} flex flex-col gap-4 p-4 sm:p-5`}>
        <h2 id="browse-h" className="text-base font-semibold text-admin-900">
          Browse
        </h2>
        <Folders folders={folders} current={folder} canEdit={can("media:edit")} base="/dashboard/media" />
        <SearchForm action="/dashboard/media" value={q} label="Search by file name" />
        {tag && (
          <p className="text-sm">
            Tag: <strong>{tag}</strong>{" "}
            <Link href="/dashboard/media" className={inlineLink}>
              Clear
            </Link>
          </p>
        )}
      </section>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {list.rows.map((m) => (
          <MediaCard
            key={m.id}
            m={m}
            canEdit={can("media:edit")}
            canDelete={can("media:delete")}
            folders={folders}
          />
        ))}
      </ul>
      {list.rows.length === 0 && (
        <p className="text-grey-500">{q || folder || tag ? "No photos match." : "No photos yet."}</p>
      )}
      <Pager base="/dashboard/media" page={list.page} pages={list.pages} params={{ q, folder, tag }} />
    </div>
  );
}
