import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Audio files live in a private Supabase Storage bucket.
 * Uploads go straight from the phone to Supabase via a signed upload URL,
 * so they don't pass through (and aren't size-limited by) our server.
 */
export const AUDIO_BUCKET = "recordings";

/** Object path layout: <songId>/<recordingId>.<ext> */
export function recordingPath(songId: string, recordingId: string, ext: string) {
  return `${songId}/${recordingId}.${ext.replace(/^\./, "").toLowerCase()}`;
}

/** Returns { signedUrl, token, path }; the browser calls uploadToSignedUrl(path, token, file). */
export async function createUploadUrl(path: string) {
  const { data, error } = await createAdminClient().storage.from(AUDIO_BUCKET).createSignedUploadUrl(path);
  if (error) throw error;
  return data;
}

/** Short-lived URL the <audio> element can stream from. */
export async function createPlaybackUrl(path: string, expiresInSeconds = 60 * 60) {
  const { data, error } = await createAdminClient()
    .storage.from(AUDIO_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error) throw error;
  return data.signedUrl;
}

export async function deleteAudio(path: string) {
  const { error } = await createAdminClient().storage.from(AUDIO_BUCKET).remove([path]);
  if (error) throw error;
}
