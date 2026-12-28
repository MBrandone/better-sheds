import { getBand } from "@/lib/band";
import { store } from "@/lib/store";
import { audioStorage } from "@/lib/storage";

/**
 * Sends the player to a short-lived URL for the recording's audio (a signed
 * Supabase Storage URL). The page links here rather than to that URL, so its
 * own URL stays the same when the page refreshes, and playback isn't interrupted.
 */
export async function GET(request: Request, { params }: RouteContext<"/[band]/recordings/[recordingId]/audio">) {
  const { band: slug, recordingId } = await params;
  const band = await getBand(slug);
  const recording = band && (await store.getRecording(band.id, recordingId));
  if (!recording) return new Response("Not found", { status: 404 });

  const url = new URL(await audioStorage.playbackUrl(recording.storage_path), request.url);
  return new Response(null, { status: 302, headers: { location: url.toString(), "cache-control": "no-store" } });
}
