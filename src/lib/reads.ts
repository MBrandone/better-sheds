import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { store } from "@/lib/store";

/**
 * Reads kept in Next's server cache, so navigating doesn't wait on the database.
 * Every write goes through a server action (app/actions.ts), which expires the
 * matching tag: a cached read is never older than the last write made in the app.
 * Each profile also lets the browser reuse a visited or prefetched page for
 * 5 minutes without asking the server again.
 *
 * Comments are not here: the recording page reads them fresh on every visit.
 */
export const TAGS = {
  band: "band",
  members: "members",
  /** Songs, their recordings, and the recordings' comment counts. */
  songs: "songs",
  /** What one person has listened to. */
  listens: (personId: string) => `listens:${personId}`,
};

export async function readBand(slug: string) {
  "use cache: remote";
  cacheTag(TAGS.band);
  cacheLife("days");
  return store.getBand(slug);
}

export async function readMembers(bandId: string) {
  "use cache: remote";
  cacheTag(TAGS.members);
  cacheLife("hours");
  return store.listMembers(bandId);
}

export async function readSongs(bandId: string) {
  "use cache: remote";
  cacheTag(TAGS.songs);
  cacheLife("minutes");
  return store.listSongs(bandId);
}

export async function readSongWithRecordings(bandId: string, songId: string) {
  "use cache: remote";
  cacheTag(TAGS.songs);
  cacheLife("minutes");
  return store.getSongWithRecordings(bandId, songId);
}

export async function readRecording(bandId: string, recordingId: string) {
  "use cache: remote";
  cacheTag(TAGS.songs);
  cacheLife("minutes");
  return store.getRecording(bandId, recordingId);
}

export async function readListenedRecordingIds(personId: string) {
  "use cache: remote";
  cacheTag(TAGS.listens(personId));
  cacheLife("minutes");
  return store.listenedRecordingIds(personId);
}
