import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { currentStaffActor } from "@/server/modules/auth/session";
import { MediaError, uploadImage } from "@/server/modules/media/library";
import { uploadVideo } from "@/server/modules/media/manage";
import { EditError } from "@/server/modules/catalog-admin/errors";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";

/**
 * `POST /api/media/upload` (multipart, field `file`, optional `alt`, `kind=video` for the video library):
 * one image or video from the dashboard.
 * Same-origin only, staff session with `media:create`, rate-limited.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) {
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
    throw e;
  }
}
