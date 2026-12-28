import "server-only";
import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/admin";

/**
 * Where audio files live. With Supabase configured, a private Storage bucket:
 * the phone uploads straight to it with a signed upload URL, so files don't
 * pass through (and aren't size-limited by) our server, and playback uses
 * short-lived signed URLs. Without it (local development), the server's memory,
 * served by /dev-storage.
 */
export type AudioStorage = {
  /** Where the browser sends the file: a PUT of the raw file with these headers. */
  createUpload(path: string, contentType: string): Promise<UploadTarget>;
  /** Size in bytes of an uploaded file, or null if there is no such file. */
  sizeOf(path: string): Promise<number | null>;
  /** A URL the <audio> element can stream from (absolute, or relative to the app). */
  playbackUrl(path: string): Promise<string>;
  remove(path: string): Promise<void>;
};

export type UploadTarget = { url: string; headers: Record<string, string> };

export const AUDIO_BUCKET = "recordings";

/** Object path layout: <songId>/<recordingId>.<ext> */
export function recordingPath(songId: string, recordingId: string, ext: string) {
  return `${songId}/${recordingId}.${ext.replace(/^\./, "").toLowerCase()}`;
}

/** Long enough to listen with pauses; the recording page asks for a new one on each visit. */
const PLAYBACK_URL_SECONDS = 4 * 60 * 60;

function createSupabaseStorage(): AudioStorage {
  const bucket = () => createAdminClient().storage.from(AUDIO_BUCKET);
  return {
    async createUpload(path, contentType) {
      const { data, error } = await bucket().createSignedUploadUrl(path);
      if (error) throw error;
      return { url: data.signedUrl, headers: { "content-type": contentType } };
    },
    async sizeOf(path) {
      const { data, error } = await bucket().info(path);
      if (error) return null;
      return data.size ?? null;
    },
    async playbackUrl(path) {
      const { data, error } = await bucket().createSignedUrl(path, PLAYBACK_URL_SECONDS);
      if (error) throw error;
      return data.signedUrl;
    },
    async remove(path) {
      const { error } = await bucket().remove([path]);
      if (error) throw error;
    },
  };
}

// ---------------------------------------------------------------------------
// In memory, for local development without Supabase
// ---------------------------------------------------------------------------

type MemoryFiles = {
  files: Map<string, { bytes: Uint8Array<ArrayBuffer>; contentType: string }>;
  /** One-time upload tokens: token -> the path and type it allows. */
  uploads: Map<string, { path: string; contentType: string }>;
};

const globalForStorage = globalThis as typeof globalThis & { __betterShedsFiles?: MemoryFiles };
export const memoryFiles = (globalForStorage.__betterShedsFiles ??= { files: new Map(), uploads: new Map() });

function createMemoryStorage(): AudioStorage {
  const { files, uploads } = memoryFiles;
  return {
    async createUpload(path, contentType) {
      const token = crypto.randomUUID();
      uploads.set(token, { path, contentType });
      return { url: `/dev-storage/${path}?token=${token}`, headers: { "content-type": contentType } };
    },
    async sizeOf(path) {
      return files.get(path)?.bytes.byteLength ?? null;
    },
    async playbackUrl(path) {
      return `/dev-storage/${path}`;
    },
    async remove(path) {
      files.delete(path);
    },
  };
}

export const audioStorage: AudioStorage = isSupabaseConfigured ? createSupabaseStorage() : createMemoryStorage();
