import "server-only";
import type { Instrument } from "@/lib/instruments";
import type { Band, Comment, Person, Song } from "@/lib/types";

/**
 * Where the app keeps its data. For now everything lives in the server's
 * memory, so it is lost when the server restarts, and each server instance
 * has its own copy. The methods are async so a real database can replace
 * this implementation later without changing the callers.
 *
 * Methods throw StoreError for problems the user can fix (e.g. a duplicate song title).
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
  getAudio(recordingId: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; contentType: string } | null>;
  /** Also deletes its audio, comments and listens. */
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
export type NewRecording = Omit<StoredRecording, "id" | "created_at" | "size_bytes"> & { bytes: Uint8Array<ArrayBuffer> };
export type NewComment = Pick<Comment, "recording_id" | "author_id" | "parent_id" | "body" | "timestamp_seconds">;

export class StoreError extends Error {}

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

const sameText = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" }) === 0;

function createSeedData() {
  const createdAt = new Date().toISOString();
  const bands = SEED.map((s) => s.band);
  const people: Person[] = SEED.flatMap(({ band, members }) =>
    members.map((name) => ({ id: `${band.id}:${slugify(name)}`, band_id: band.id, name, instrument: null })),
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
  /** `${recordingId}/${personId}` -> how far playback got, once the recording counts as listened */
  const listens = new Map<string, number>();
  return { bands, people, songs, recordings, audio, comments, listens };
}

type MemoryData = ReturnType<typeof createSeedData>;

function createMemoryStore(data: MemoryData): Store {
  const { bands, people, songs, audio, listens } = data;

  const personName = (id: string | null) => people.find((p) => p.id === id)?.name ?? null;
  // Read at display time, so a new name or instrument shows on old comments too.
  const withAuthor = (c: Comment): Comment => {
    const author = people.find((p) => p.id === c.author_id);
    return { ...c, author_name: author?.name, author_instrument: author?.instrument ?? null };
  };
  const summarize = (r: StoredRecording): RecordingSummary => ({
    ...r,
    song_title: songs.find((s) => s.id === r.song_id)?.title ?? "",
    uploader_name: personName(r.uploaded_by),
    comment_count: data.comments.filter((c) => c.recording_id === r.id).length,
  });
  const bandSong = (bandId: string, songId: string) => songs.find((s) => s.id === songId && s.band_id === bandId);
  const checkTitle = (bandId: string, title: string, exceptId?: string) => {
    if (songs.some((s) => s.band_id === bandId && !s.archived && s.id !== exceptId && sameText(s.title, title))) {
      throw new StoreError(`There is already a song called “${title}”.`);
    }
  };

  return {
    async getBand(slug) {
      return bands.find((b) => b.slug === slug) ?? null;
    },

    async listMembers(bandId) {
      return people.filter((p) => p.band_id === bandId);
    },

    async addPerson(bandId, name) {
      const existing = people.find((p) => p.band_id === bandId && sameText(p.name, name));
      if (existing) return existing;
      const person: Person = { id: `${bandId}:${crypto.randomUUID()}`, band_id: bandId, name, instrument: null };
      people.push(person);
      return person;
    },

    async setInstrument(personId, instrument) {
      const person = people.find((p) => p.id === personId);
      if (person) person.instrument = instrument;
    },

    async listSongs(bandId) {
      return songs
        .filter((s) => s.band_id === bandId && !s.archived)
        .map((s) => ({ ...s, recordings: data.recordings.filter((r) => r.song_id === s.id).map(summarize) }));
    },

    async getSong(bandId, songId) {
      return bandSong(bandId, songId) ?? null;
    },

    async addSong(bandId, { title, notes }) {
      checkTitle(bandId, title);
      const archived = songs.find((s) => s.band_id === bandId && s.archived && sameText(s.title, title));
      if (archived) {
        archived.archived = false;
        archived.notes = notes ?? archived.notes;
        return archived;
      }
      const song: Song = {
        id: crypto.randomUUID(),
        band_id: bandId,
        title,
        notes,
        archived: false,
        created_at: new Date().toISOString(),
      };
      songs.push(song);
      return song;
    },

    async updateSong(bandId, songId, { title, notes }) {
      const song = bandSong(bandId, songId);
      if (!song) throw new StoreError("This song doesn't exist anymore.");
      checkTitle(bandId, title, songId);
      song.title = title;
      song.notes = notes;
      return song;
    },

    async archiveSong(bandId, songId) {
      const song = bandSong(bandId, songId);
      if (song) song.archived = true;
    },

    async addRecording({ bytes, ...input }) {
      const recording: StoredRecording = {
        ...input,
        id: crypto.randomUUID(),
        size_bytes: bytes.byteLength,
        created_at: new Date().toISOString(),
      };
      data.recordings.push(recording);
      audio.set(recording.id, { bytes, contentType: input.content_type });
      return recording;
    },

    async getRecording(bandId, recordingId) {
      const recording = data.recordings.find((r) => r.id === recordingId);
      if (!recording || !bandSong(bandId, recording.song_id)) return null;
      return summarize(recording);
    },

    async getAudio(recordingId) {
      return audio.get(recordingId) ?? null;
    },

    async deleteRecording(recordingId) {
      data.recordings = data.recordings.filter((r) => r.id !== recordingId);
      data.comments = data.comments.filter((c) => c.recording_id !== recordingId);
      audio.delete(recordingId);
      for (const key of listens.keys()) if (key.startsWith(`${recordingId}/`)) listens.delete(key);
    },

    async listComments(recordingId) {
      return data.comments.filter((c) => c.recording_id === recordingId).map(withAuthor);
    },

    async getComment(commentId) {
      const comment = data.comments.find((c) => c.id === commentId);
      return comment ? withAuthor(comment) : null;
    },

    async addComment(input) {
      if (input.parent_id) {
        const parent = data.comments.find((c) => c.id === input.parent_id);
        if (!parent || parent.recording_id !== input.recording_id) throw new StoreError("This comment doesn't exist anymore.");
        if (parent.parent_id) throw new StoreError("You can only reply to a comment, not to a reply.");
      }
      const comment: Comment = {
        ...input,
        timestamp_seconds: input.parent_id ? null : input.timestamp_seconds,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        edited_at: null,
      };
      data.comments.push(comment);
      return withAuthor(comment);
    },

    async editComment(commentId, body) {
      const comment = data.comments.find((c) => c.id === commentId);
      if (!comment) throw new StoreError("This comment doesn't exist anymore.");
      comment.body = body;
      comment.edited_at = new Date().toISOString();
      return withAuthor(comment);
    },

    async deleteComment(commentId) {
      data.comments = data.comments.filter((c) => c.id !== commentId && c.parent_id !== commentId);
    },

    async listenedRecordingIds(personId) {
      const ids = new Set<string>();
      for (const key of listens.keys()) {
        const [recordingId, who] = key.split("/");
        if (who === personId) ids.add(recordingId);
      }
      return ids;
    },

    async markListened(recordingId, personId, heardSeconds) {
      listens.set(`${recordingId}/${personId}`, Math.max(0, heardSeconds));
    },
  };
}

// Keep the data across hot reloads in development, but rebuild the methods so code changes apply.
const globalForStore = globalThis as typeof globalThis & { __betterShedsData?: MemoryData };
const memoryData = (globalForStore.__betterShedsData ??= createSeedData());
// Data kept from before recordings had a label.
for (const r of memoryData.recordings) r.label ??= null;
export const store: Store = createMemoryStore(memoryData);
