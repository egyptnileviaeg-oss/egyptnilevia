import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { readStoredFile, statStoredFile } from "@/server/modules/media/storage";

/**
 * Serves uploaded media from disk (D-045). Keys are content-addressed per asset version, so files never
 * change and can be cached for a year. Only `.webp` images under `images/` and `.mp4`/`.webm` videos
 * under `videos/` are served; videos support byte ranges so browsers can seek.
 */
const HEADERS = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(request: Request, { params }: RouteContext<"/media/[...key]">) {
  const key = (await params).key.join("/");
  if (/^images\/[a-z0-9]+\/[a-z0-9-]+\.webp$/.test(key)) {
    const data = await readStoredFile(key);
    if (!data) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(data), { headers: { ...HEADERS, "Content-Type": "image/webp" } });
  }
  const video = key.match(/^videos\/[a-z0-9]+\/[a-z0-9-]+\.(mp4|webm)$/);
  if (!video) return new Response("Not found", { status: 404 });
  const file = await statStoredFile(key);
  if (!file) return new Response("Not found", { status: 404 });
  const type = video[1] === "mp4" ? "video/mp4" : "video/webm";
  const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  let start = 0;
  let end = file.size - 1;
  if (range) {
    if (range[1]) start = Number(range[1]);
    if (range[2]) end = Math.min(Number(range[2]), file.size - 1);
    if (!range[1] && range[2]) start = Math.max(0, file.size - Number(range[2]));
    if (start > end || start >= file.size)
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${file.size}` } });
  }
  const stream = Readable.toWeb(createReadStream(file.full, { start, end })) as ReadableStream;
  return new Response(stream, {
    status: range ? 206 : 200,
    headers: {
      // iPhones fetch videos in byte ranges and refuse a reply that a proxy or CDN re-compressed or
      // answered from a cached whole-file copy: keep video caching in the browser and forbid transforms.
      "Cache-Control": "private, max-age=604800, no-transform",
      "X-Content-Type-Options": "nosniff",
      "Content-Encoding": "identity",
      Vary: "Range",
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Content-Length": String(end - start + 1),
      ...(range ? { "Content-Range": `bytes ${start}-${end}/${file.size}` } : {}),
    },
  });
}

/** Some phone players ask for the size first. */
export async function HEAD(request: Request, ctx: RouteContext<"/media/[...key]">) {
  const res = await GET(request, ctx);
  await res.body?.cancel();
  return new Response(null, { status: res.status, headers: res.headers });
}
