import { isSupabaseConfigured } from "@/lib/supabase/admin";
import { memoryFiles } from "@/lib/storage";
import { MAX_UPLOAD_BYTES, TOO_BIG_MESSAGE } from "@/lib/audio";

/**
 * Stands in for Supabase Storage when it isn't configured (local development):
 * PUT with a one-time token from startUpload stores a file in memory, GET streams it.
 */

async function filePath(params: RouteContext<"/dev-storage/[...path]">["params"]) {
  if (isSupabaseConfigured) return null;
  return (await params).path.join("/");
}

export async function PUT(request: Request, { params }: RouteContext<"/dev-storage/[...path]">) {
  const path = await filePath(params);
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const upload = memoryFiles.uploads.get(token);
  if (!path || !upload || upload.path !== path) return Response.json({ error: "Invalid upload URL" }, { status: 403 });

  if (Number(request.headers.get("content-length")) > MAX_UPLOAD_BYTES) {
    return Response.json({ error: TOO_BIG_MESSAGE }, { status: 413 });
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return Response.json({ error: TOO_BIG_MESSAGE }, { status: 413 });

  memoryFiles.uploads.delete(token);
  memoryFiles.files.set(path, { bytes, contentType: upload.contentType });
  return Response.json({ Key: path });
}

/** Supports byte ranges, which Safari needs to play (and seek in) an <audio> element. */
export async function GET(request: Request, { params }: RouteContext<"/dev-storage/[...path]">) {
  const path = await filePath(params);
  const file = path && memoryFiles.files.get(path);
  if (!file) return new Response("Not found", { status: 404 });

  const { bytes, contentType } = file;
  const size = bytes.byteLength;
  const headers = {
    "content-type": contentType,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=3600",
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (!range || (range[1] === "" && range[2] === "")) {
    return new Response(bytes, { headers: { ...headers, "content-length": String(size) } });
  }

  // "bytes=100-199", "bytes=100-" or "bytes=-500" (the last 500 bytes)
  const start = range[1] === "" ? Math.max(0, size - Number(range[2])) : Number(range[1]);
  const end = range[1] === "" || range[2] === "" ? size - 1 : Math.min(Number(range[2]), size - 1);
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  }
  return new Response(bytes.subarray(start, end + 1), {
    status: 206,
    headers: { ...headers, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${size}` },
  });
}
