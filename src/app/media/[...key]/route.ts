import { readStoredFile } from "@/server/modules/media/storage";

/**
 * Serves uploaded media from disk (D-045). Keys are content-addressed per asset, so files never change
 * and can be cached for a year. Only `.webp` images under `images/` are served.
 */
export async function GET(_: Request, { params }: RouteContext<"/media/[...key]">) {
  const key = (await params).key.join("/");
  if (!/^images\/[a-z0-9]+\/[a-z0-9-]+\.webp$/.test(key)) return new Response("Not found", { status: 404 });
  const data = await readStoredFile(key);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
