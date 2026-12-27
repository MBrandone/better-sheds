import { getBand, getCurrentPerson } from "@/lib/band";
import { store } from "@/lib/store";
import { audioTypeFor, MAX_UPLOAD_BYTES } from "@/lib/audio";

/**
 * Upload a recording to a song. The body is the raw audio file; the file
 * name, rehearsal date, optional label and duration come in the query string.
 * A Route Handler rather than a Server Action, so the browser can report upload progress.
 */
export async function POST(request: Request, { params }: RouteContext<"/[band]/songs/[songId]/recordings">) {
  const { band: slug, songId } = await params;
  const band = await getBand(slug);
  const song = band && (await store.getSong(band.id, songId));
  if (!band || !song || song.archived) return error(404, "This song doesn't exist anymore.");

  const query = new URL(request.url).searchParams;
  const fileName = query.get("fileName") ?? "";
  const recordedOn = query.get("recordedOn") ?? "";
  const duration = Number(query.get("durationSeconds"));
  const label = query.get("label")?.trim() || null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(recordedOn) || Number.isNaN(Date.parse(recordedOn))) {
    return error(400, "Pick the date of the rehearsal.");
  }
  if (label && label.length > 80) return error(400, "A label is at most 80 characters long.");
  const contentType = audioTypeFor(fileName, request.headers.get("content-type") ?? "");
  if (!contentType) return error(415, "This file type isn't supported. Use .m4a, .mp3, .wav, .aac, .ogg, .amr or .3gp.");
  if (Number(request.headers.get("content-length")) > MAX_UPLOAD_BYTES) return error(413, tooBig);

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) return error(400, "This file is empty.");
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return error(413, tooBig);

  const person = await getCurrentPerson(band);
  const recording = await store.addRecording({
    song_id: song.id,
    uploaded_by: person?.id ?? null,
    recorded_on: recordedOn,
    label,
    content_type: contentType,
    duration_seconds: Number.isFinite(duration) && duration > 0 ? duration : null,
    bytes,
  });
  return Response.json({ ok: true, recordingId: recording.id }, { status: 201 });
}

const tooBig = "This file is over 50 MB. Set the recorder to a compressed format.";

function error(status: number, message: string) {
  return Response.json({ ok: false, error: message }, { status });
}
