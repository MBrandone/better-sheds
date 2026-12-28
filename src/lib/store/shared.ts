import "server-only";
import type { Instrument } from "@/lib/instruments";
import type { Band, Comment, Person, Song } from "@/lib/types";

/**
 * Where the app keeps its data: Supabase Postgres (supabase.ts) when it is
 * configured, otherwise the server's memory (memory.ts, local development only).
 * Audio files are kept apart, in `@/lib/storage`.
 *
 * Methods throw StoreError for problems the user can fix (e.g. a duplicate song title).
 * Ids that don't exist (or aren't valid ids) read as null, never as an error.
 */
export type Store = {
  getBand(slug: string): Promise<Band | null>;

  listMembers(bandId: string): Promise<Person[]>;
  /** Returns the existing person if the band already has someone with that name. */
  addPerson(bandId: string, name: string): Promise<Person>;
  setInstrument(personId: string, instrument: Instrument): Promise<void>;

  /** Songs that aren't archived, with their recordings. */
  listSongs(bandId: string): Promise<SongWithRecordings[]>;
  getSong(bandId: string, songId: string): Promise<Song | null>;
  /** Adding the title of an archived song brings that song back. */
  addSong(bandId: string, input: SongInput): Promise<Song>;
  updateSong(bandId: string, songId: string, input: SongInput): Promise<Song>;
  archiveSong(bandId: string, songId: string): Promise<void>;

  addRecording(input: NewRecording): Promise<StoredRecording>;
  getRecording(bandId: string, recordingId: string): Promise<RecordingSummary | null>;
  /** Also deletes its comments and listens, but not its audio file. */
  deleteRecording(recordingId: string): Promise<void>;

  listComments(recordingId: string): Promise<Comment[]>;
  getComment(commentId: string): Promise<Comment | null>;
  addComment(input: NewComment): Promise<Comment>;
  editComment(commentId: string, body: string): Promise<Comment>;
  /** Also deletes its replies. */
  deleteComment(commentId: string): Promise<void>;

  /** Ids of the recordings this person has listened to (rule C4). */
  listenedRecordingIds(personId: string): Promise<Set<string>>;
  markListened(recordingId: string, personId: string, heardSeconds: number): Promise<void>;
};

export type StoredRecording = {
  id: string;
  song_id: string;
  uploaded_by: string | null;
  recorded_on: string; // YYYY-MM-DD
  label: string | null;
  /** In `@/lib/storage`, see recordingPath(). */
  storage_path: string;
  content_type: string;
  size_bytes: number;
  duration_seconds: number | null;
  created_at: string;
};

export type RecordingSummary = StoredRecording & {
  song_title: string;
  uploader_name: string | null;
  comment_count: number;
};
export type SongWithRecordings = Song & { recordings: RecordingSummary[] };

export type SongInput = { title: string; notes: string | null };
export type NewRecording = Omit<StoredRecording, "created_at"> & { id: string };
export type NewComment = Pick<Comment, "recording_id" | "author_id" | "parent_id" | "body" | "timestamp_seconds">;

export class StoreError extends Error {}

/** Case- and accent-insensitive comparison, for names and song titles. */
export const sameText = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" }) === 0;
