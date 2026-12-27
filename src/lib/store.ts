import "server-only";
import type { Band, Comment, Person, Song } from "@/lib/types";

/**
 * Where the app keeps its data. For now everything lives in the server's
 * memory, so it is lost when the server restarts, and each server instance
 * has its own copy. The methods are async so a real database can replace
 * this implementation later without changing the callers.
 */
export type Store = {
  getBand(slug: string): Promise<Band | null>;
  listMembers(bandId: string): Promise<Person[]>;
  listSongs(bandId: string): Promise<SongWithRecordings[]>;
  getSong(bandId: string, songId: string): Promise<Song | null>;
  addRecording(input: NewRecording): Promise<StoredRecording>;
  getRecording(bandId: string, recordingId: string): Promise<RecordingDetails | null>;
  getAudio(recordingId: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; contentType: string } | null>;
  listComments(recordingId: string): Promise<Comment[]>;
  /** Throws ListenRequiredError for a whole-recording comment by someone who hasn't listened to it. */
  addComment(input: NewComment): Promise<Comment>;
  hasListened(recordingId: string, personId: string): Promise<boolean>;
  markListened(recordingId: string, personId: string, heardSeconds: number): Promise<void>;
};

export type StoredRecording = {
  id: string;
  song_id: string;
  uploaded_by: string | null;
  recorded_on: string; // YYYY-MM-DD
  content_type: string;
  size_bytes: number;
  duration_seconds: number | null;
  created_at: string;
};

export type RecordingSummary = StoredRecording & { uploader_name: string | null };
export type RecordingDetails = RecordingSummary & { song_title: string };
export type SongWithRecordings = Song & { recordings: RecordingSummary[] };

export type NewRecording = Omit<StoredRecording, "id" | "created_at" | "size_bytes"> & { bytes: Uint8Array<ArrayBuffer> };
export type NewComment = Pick<Comment, "recording_id" | "author_id" | "body" | "timestamp_seconds">;

export class ListenRequiredError extends Error {
  constructor() {
    super("Listen to the whole recording before commenting on it as a whole.");
  }
}

// ---------------------------------------------------------------------------
// Seed data. Ids are fixed so the name remembered on each phone stays valid after a restart.
// ---------------------------------------------------------------------------

const SEED: { band: Band; songs: string[]; members: string[] }[] = [
  {
    band: { id: "final-girl", slug: "final-girl", name: "Final Girl" },
    songs: [
      "UFO", "Ready to love", "Supernova", "Bay", "Empty Shell", "Sure it was fun",
      "City Stars", "Ride With You", "No Control", "Stay", "Pebble in your shoe",
    ],
    members: ["Brandone", "Kaveh", "Alesia", "Théo", "Pierre-Olivier"],
  },
];

/** "Pebble in your shoe" -> "pebble-in-your-shoe" ; "Théo" -> "theo" */
function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function createMemoryStore(): Store {
  const createdAt = new Date().toISOString();
  const bands = SEED.map((s) => s.band);
  const people: Person[] = SEED.flatMap(({ band, members }) =>
    members.map((name) => ({ id: `${band.id}:${slugify(name)}`, band_id: band.id, name })),
  );
  const songs: Song[] = SEED.flatMap(({ band, songs }) =>
    songs.map((title) => ({
      id: slugify(title),
      band_id: band.id,
      title,
      notes: null,
      archived: false,
      created_at: createdAt,
    })),
  );
  const recordings: StoredRecording[] = [];
  const audio = new Map<string, { bytes: Uint8Array<ArrayBuffer>; contentType: string }>();
  const comments: Comment[] = [];
  /** `${recordingId}/${personId}` -> heard seconds, once the recording counts as listened */
  const listens = new Map<string, number>();

  const personName = (id: string | null) => people.find((p) => p.id === id)?.name ?? null;
  const summarize = (r: StoredRecording): RecordingSummary => ({ ...r, uploader_name: personName(r.uploaded_by) });

  return {
    async getBand(slug) {
      return bands.find((b) => b.slug === slug) ?? null;
    },

    async listMembers(bandId) {
      return people.filter((p) => p.band_id === bandId);
    },

    async listSongs(bandId) {
      return songs
        .filter((s) => s.band_id === bandId && !s.archived)
        .map((s) => ({ ...s, recordings: recordings.filter((r) => r.song_id === s.id).map(summarize) }));
    },

    async getSong(bandId, songId) {
      return songs.find((s) => s.id === songId && s.band_id === bandId) ?? null;
    },

    async addRecording({ bytes, ...input }) {
      const recording: StoredRecording = {
        ...input,
        id: crypto.randomUUID(),
        size_bytes: bytes.byteLength,
        created_at: new Date().toISOString(),
      };
      recordings.push(recording);
      audio.set(recording.id, { bytes, contentType: input.content_type });
      return recording;
    },

    async getRecording(bandId, recordingId) {
      const recording = recordings.find((r) => r.id === recordingId);
      const song = recording && songs.find((s) => s.id === recording.song_id && s.band_id === bandId);
      if (!recording || !song) return null;
      return { ...summarize(recording), song_title: song.title };
    },

    async getAudio(recordingId) {
      return audio.get(recordingId) ?? null;
    },

    async listComments(recordingId) {
      return comments.filter((c) => c.recording_id === recordingId);
    },

    async addComment(input) {
      // Same rule as the comments_require_listen trigger in 0001_init.sql.
      if (input.timestamp_seconds == null && !listens.has(`${input.recording_id}/${input.author_id}`)) {
        throw new ListenRequiredError();
      }
      const comment: Comment = {
        ...input,
        id: crypto.randomUUID(),
        author_name: personName(input.author_id) ?? undefined,
        parent_id: null,
        created_at: new Date().toISOString(),
      };
      comments.push(comment);
      return comment;
    },

    async hasListened(recordingId, personId) {
      return listens.has(`${recordingId}/${personId}`);
    },

    async markListened(recordingId, personId, heardSeconds) {
      listens.set(`${recordingId}/${personId}`, Math.max(0, heardSeconds));
    },
  };
}

// Keep one store across hot reloads in development.
const globalForStore = globalThis as typeof globalThis & { __betterShedsStore?: Store };
export const store: Store = (globalForStore.__betterShedsStore ??= createMemoryStore());
