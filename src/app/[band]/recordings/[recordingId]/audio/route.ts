import { getBand } from "@/lib/band";
import { store } from "@/lib/store";

/**
 * Streams a recording's audio. Supports byte ranges, which Safari needs
 * to play (and seek in) an <audio> element.
 */
export async function GET(request: Request, { params }: RouteContext<"/[band]/recordings/[recordingId]/audio">) {
  const { band: slug, recordingId } = await params;
  const band = await getBand(slug);
  const recording = band && (await store.getRecording(band.id, recordingId));
  const audio = recording && (await store.getAudio(recording.id));
  if (!audio) return new Response("Not found", { status: 404 });

  const { bytes, contentType } = audio;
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
