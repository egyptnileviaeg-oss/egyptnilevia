import path from "node:path";
import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { currentStaffActor } from "@/server/modules/auth/session";
import { MediaError, uploadImage } from "@/server/modules/media/library";
import { uploadVideo } from "@/server/modules/media/manage";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { isSameOrigin } from "@/server/modules/security/same-origin";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";

/**
 * `POST /api/media/upload` (multipart, field `file`, optional `alt`, `kind=video` for the video library):
 * one image or video from the dashboard.
 * Same-origin only, staff session with `media:create`, rate-limited.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-site request refused." }, { status: 403, headers });
  }
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  if (!(await consumeAll([`media:user:${actor.userId}`], RATE_LIMITS.mediaUpload))) {
    return NextResponse.json({ error: "Too many uploads. Wait a few minutes." }, { status: 429, headers });
  }
  const length = Number(request.headers.get("content-length") ?? 0);
  const video = new URL(request.url).searchParams.get("kind") === "video";
  const limitMb = video ? env().MEDIA_MAX_VIDEO_MB : env().MEDIA_MAX_UPLOAD_MB;
  if (length > (limitMb + 1) * 1024 * 1024) {
    return NextResponse.json({ error: "The file is too large." }, { status: 413, headers });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File))
    return NextResponse.json({ error: "Choose a file." }, { status: 400, headers });
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const result = video
      ? await uploadVideo(actor, { name: file.name, bytes })
      : await uploadImage(actor, { name: file.name, bytes }, String(form?.get("alt") ?? ""));
    return NextResponse.json(result, { headers });
  } catch (e) {
    if (e instanceof AuthorizationError)
      return NextResponse.json({ error: e.message }, { status: 403, headers });
    if (e instanceof MediaError || e instanceof EditError)
      return NextResponse.json({ error: e.message }, { status: 400, headers });
    console.error("[media upload]", e);
    return NextResponse.json({ error: explain(e) }, { status: 500, headers });
  }
}

/**
 * A plain reason for a server-side failure, shown to signed-in staff only, so a hosting problem
 * (media folder missing or read-only, image library unavailable) can be fixed without reading logs.
 */
function explain(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code && ["EACCES", "EPERM", "EROFS", "ENOENT", "ENOTDIR", "ENOSPC"].includes(code)) {
    const folder = path.resolve(process.cwd(), env().MEDIA_ROOT);
    return code === "ENOSPC"
      ? "The server disk is full, so the photo could not be saved."
      : `The server could not save the photo in the media folder (${folder}, ${code}). Check that MEDIA_ROOT points to a folder that exists and the app can write to.`;
  }
  const message = e instanceof Error ? e.message : String(e);
  if (/sharp|libvips|vips/i.test(message))
    return `The server could not process the image (${message.slice(0, 200)}).`;
  return `The server could not finish the upload (${message.slice(0, 200)}).`;
}
