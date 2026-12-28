import { NextResponse } from "next/server";
import { currentStaffActor } from "@/server/modules/auth/session";
import { MediaError } from "@/server/modules/media/library";
import { saveVideoCover, videosWithoutCover } from "@/server/modules/media/manage";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { isSameOrigin } from "@/server/modules/security/same-origin";

/**
 * Video covers (D-082). The server has no video decoder, so a signed-in staff member's browser asks which
 * videos have no cover (GET), takes the first frame and sends it back (POST, multipart `id` and `file`).
 */
const headers = { "Cache-Control": "no-store" };
const MAX_BYTES = 6 * 1024 * 1024;

export async function GET() {
  return answer(async (actor) => ({ videos: await videosWithoutCover(actor) }));
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request refused." }, { status: 403, headers });
  return answer(async (actor) => {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) throw new MediaError("tooLarge");
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    const id = form?.get("id");
    if (!(file instanceof File) || typeof id !== "string") throw new MediaError("notImage");
    if (file.size > MAX_BYTES) throw new MediaError("tooLarge");
    await saveVideoCover(actor, id, Buffer.from(await file.arrayBuffer()));
    return { ok: true };
  });
}

type Actor = NonNullable<Awaited<ReturnType<typeof currentStaffActor>>>;

async function answer(work: (actor: Actor) => Promise<object>) {
  const actor = await currentStaffActor();
  if (!actor) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  try {
    return NextResponse.json(await work(actor), { headers });
  } catch (e) {
    if (e instanceof AuthorizationError) return NextResponse.json({ error: e.message }, { status: 403, headers });
    if (e instanceof MediaError) return NextResponse.json({ error: e.message }, { status: 400, headers });
    console.error("[media cover]", e);
    return NextResponse.json({ error: "The cover could not be saved." }, { status: 500, headers });
  }
}
