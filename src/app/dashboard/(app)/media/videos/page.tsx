import type { Metadata } from "next";
import Link from "next/link";
import { env } from "@/server/env";
import { requireStaff } from "@/server/modules/auth/session";
import { listMedia } from "@/server/modules/media/library";
import { listFolders } from "@/server/modules/media/manage";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader, Pager } from "../../ui";
import { MediaCard } from "../MediaCard";
import { Uploader } from "../Uploader";

export const metadata: Metadata = { title: "Video library" };

export default async function VideosPage({ searchParams }: PageProps<"/dashboard/media/videos">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "media:view")) return <NoAccess />;
  const page = Number((await searchParams).page) || 1;
  const [list, folders] = await Promise.all([listMedia(actor, { kind: "VIDEO", page }), listFolders(actor)]);
  const can = (p: "media:edit" | "media:delete" | "media:create") => hasPermission(actor.permissions, p);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Video library"
        description={
          <>
            MP4 or WebM videos for the homepage hero and Reels. Keep them short (under a minute) and
            compressed, ideally under 20 MB, so pages stay fast.{" "}
            <Link href="/dashboard/media" className={inlineLink}>
              Photos
            </Link>
          </>
        }
      />
      {can("media:create") && <Uploader maxMb={env().MEDIA_MAX_VIDEO_MB} video />}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.rows.map((m) => (
          <MediaCard
            key={m.id}
            m={m}
            canEdit={can("media:edit")}
            canDelete={can("media:delete")}
            folders={folders}
            video
          />
        ))}
      </ul>
      {list.rows.length === 0 && <p className="text-grey-500">No videos yet.</p>}
      <Pager base="/dashboard/media/videos" page={list.page} pages={list.pages} params={{}} />
    </div>
  );
}
