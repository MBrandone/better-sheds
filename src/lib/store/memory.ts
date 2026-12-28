import "server-only";
import type { Band, Comment, Person, Song } from "@/lib/types";
import { sameText, StoreError, type RecordingSummary, type Store, type StoredRecording } from "./shared";

/**
 * Everything in the server's memory, for local development without Supabase:
 * lost when the server restarts. Audio files are in `@/lib/storage`.
 */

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
  const comments: Comment[] = [];
  /** `${recordingId}/${personId}` -> how far playback got, once the recording counts as listened */
  const listens = new Map<string, number>();
  return { bands, people, songs, recordings, comments, listens };
}

type MemoryData = ReturnType<typeof createSeedData>;

function createMemoryStore(data: MemoryData): Store {
  const { bands, people, songs, listens } = data;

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

    async addRecording(input) {
      const recording: StoredRecording = { ...input, created_at: new Date().toISOString() };
      data.recordings.push(recording);
      return recording;
    },

    async getRecording(bandId, recordingId) {
      const recording = data.recordings.find((r) => r.id === recordingId);
      if (!recording || !bandSong(bandId, recording.song_id)) return null;
      return summarize(recording);
    },

    async deleteRecording(recordingId) {
      data.recordings = data.recordings.filter((r) => r.id !== recordingId);
      data.comments = data.comments.filter((c) => c.recording_id !== recordingId);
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
export const memoryStore: Store = createMemoryStore(memoryData);
