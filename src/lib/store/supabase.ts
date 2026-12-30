import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { isInstrument } from "@/lib/instruments";
import type { Comment, Person, Song } from "@/lib/types";
import { sameText, StoreError, type RecordingSummary, type Store, type StoredRecording } from "./shared";

/**
 * Supabase Postgres, through the server-side client (secret key).
 * Schema: supabase/migrations/0001_init.sql. Rows are mapped to the app's types here.
 */

type RecordingRow = Omit<StoredRecording, "content_type" | "duration_seconds" | "size_bytes"> & {
  mime_type: string;
  size_bytes: number | string;
  duration_seconds: number | string | null;
};
type RecordingWithRelations = RecordingRow & {
  song: { title: string; band_id: string } | null;
  uploader: { name: string } | null;
  comments: { count: number }[];
};
type CommentRow = Omit<Comment, "author_name" | "author_instrument" | "timestamp_seconds"> & {
  timestamp_seconds: number | string | null;
  author: { name: string; instrument: string | null } | null;
};
type PersonRow = Omit<Person, "instrument"> & { instrument: string | null };

const RECORDING_COLUMNS =
  "id, song_id, uploaded_by, recorded_on, label, storage_path, mime_type, size_bytes, duration_seconds, created_at";
const RECORDING_SELECT = `${RECORDING_COLUMNS}, song:songs(title, band_id), uploader:people!recordings_uploaded_by_fkey(name), comments(count)`;
const SONG_COLUMNS = "id, band_id, title, notes, archived, created_at";
const COMMENT_SELECT =
  "id, recording_id, author_id, parent_id, body, timestamp_seconds, created_at, edited_at, author:people!comments_author_id_fkey(name, instrument)";

/** Postgres rejects a malformed uuid with an error; the app treats it as "not found". */
const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
/** numeric columns come back as strings when they don't fit a JS number exactly. */
const toNumber = (value: number | string | null) => (value == null ? null : Number(value));

const UNIQUE_VIOLATION = "23505";

function check<T>({ data, error }: { data: T; error: PostgrestError | null }): T {
  if (error) throw new Error(`Supabase: ${error.message}`, { cause: error });
  return data;
}

function toPerson(row: PersonRow): Person {
  return { ...row, instrument: isInstrument(row.instrument) ? row.instrument : null };
}

function toRecording({ mime_type, size_bytes, duration_seconds, ...row }: RecordingRow): StoredRecording {
  return { ...row, content_type: mime_type, size_bytes: Number(size_bytes), duration_seconds: toNumber(duration_seconds) };
}

function toSummary({ song, uploader, comments, ...row }: RecordingWithRelations): RecordingSummary {
  return {
    ...toRecording(row),
    song_title: song?.title ?? "",
    uploader_name: uploader?.name ?? null,
    comment_count: comments[0]?.count ?? 0,
  };
}

function toComment({ author, timestamp_seconds, ...row }: CommentRow): Comment {
  return {
    ...row,
    timestamp_seconds: toNumber(timestamp_seconds),
    author_name: author?.name,
    author_instrument: isInstrument(author?.instrument) ? author.instrument : null,
  };
}

export function createSupabaseStore(): Store {
  const db = createAdminClient();

  const songsOf = async (bandId: string) =>
    check(await db.from("songs").select(SONG_COLUMNS).eq("band_id", bandId)) as Song[];

  /** Throws if another song that isn't archived already has this title. */
  const checkTitle = (songs: Song[], title: string, exceptId?: string) => {
    if (songs.some((s) => !s.archived && s.id !== exceptId && sameText(s.title, title))) {
      throw new StoreError(`There is already a song called “${title}”.`);
    }
  };
  /** The unique index catches two people saving the same title at once. */
  const duplicateTitle = (error: PostgrestError | null, title: string) => {
    if (error?.code === UNIQUE_VIOLATION) throw new StoreError(`There is already a song called “${title}”.`);
  };

  const getComment = async (commentId: string) => {
    if (!isUuid(commentId)) return null;
    const row = check(await db.from("comments").select(COMMENT_SELECT).eq("id", commentId).maybeSingle());
    return row ? toComment(row as unknown as CommentRow) : null;
  };

  return {
    async getBand(slug) {
      return check(await db.from("bands").select("id, slug, name").eq("slug", slug).maybeSingle());
    },

    async listMembers(bandId) {
      const rows = check(
        await db.from("people").select("id, band_id, name, instrument").eq("band_id", bandId).order("created_at"),
      );
      return (rows as PersonRow[]).map(toPerson);
    },

    async addPerson(bandId, name) {
      const existing = (await this.listMembers(bandId)).find((p) => sameText(p.name, name));
      if (existing) return existing;
      const { data, error } = await db
        .from("people")
        .insert({ band_id: bandId, name })
        .select("id, band_id, name, instrument")
        .single();
      if (error?.code === UNIQUE_VIOLATION) {
        // Added at the same moment from another phone.
        const added = (await this.listMembers(bandId)).find((p) => sameText(p.name, name));
        if (added) return added;
      }
      return toPerson(check({ data, error }) as PersonRow);
    },

    async listSongs(bandId) {
      const rows = check(
        await db
          .from("songs")
          .select(`${SONG_COLUMNS}, recordings(${RECORDING_SELECT})`)
          .eq("band_id", bandId)
          .eq("archived", false),
      ) as unknown as (Song & { recordings: RecordingWithRelations[] })[];
      return rows.map((s) => ({ ...s, recordings: s.recordings.map(toSummary) }));
    },

    async getSong(bandId, songId) {
      if (!isUuid(songId)) return null;
      return check(
        await db.from("songs").select(SONG_COLUMNS).eq("id", songId).eq("band_id", bandId).maybeSingle(),
      ) as Song | null;
    },

    async getSongWithRecordings(bandId, songId) {
      if (!isUuid(songId)) return null;
      const row = check(
        await db
          .from("songs")
          .select(`${SONG_COLUMNS}, recordings(${RECORDING_SELECT})`)
          .eq("id", songId)
          .eq("band_id", bandId)
          .eq("archived", false)
          .maybeSingle(),
      ) as unknown as (Song & { recordings: RecordingWithRelations[] }) | null;
      return row && { ...row, recordings: row.recordings.map(toSummary) };
    },

    async addSong(bandId, { title, notes }) {
      const songs = await songsOf(bandId);
      checkTitle(songs, title);
      const archived = songs.find((s) => s.archived && sameText(s.title, title));
      const { data, error } = archived
        ? await db
            .from("songs")
            .update({ archived: false, notes: notes ?? archived.notes })
            .eq("id", archived.id)
            .select(SONG_COLUMNS)
            .single()
        : await db.from("songs").insert({ band_id: bandId, title, notes }).select(SONG_COLUMNS).single();
      duplicateTitle(error, title);
      return check({ data, error }) as Song;
    },

    async updateSong(bandId, songId, { title, notes }) {
      const songs = await songsOf(bandId);
      if (!songs.some((s) => s.id === songId)) throw new StoreError("This song doesn't exist anymore.");
      checkTitle(songs, title, songId);
      const { data, error } = await db
        .from("songs")
        .update({ title, notes })
        .eq("id", songId)
        .select(SONG_COLUMNS)
        .single();
      duplicateTitle(error, title);
      return check({ data, error }) as Song;
    },

    async archiveSong(bandId, songId) {
      if (!isUuid(songId)) return;
      check(await db.from("songs").update({ archived: true }).eq("id", songId).eq("band_id", bandId));
    },

    async addRecording({ content_type, ...input }) {
      const row = check(
        await db
          .from("recordings")
          .insert({ ...input, mime_type: content_type })
          .select(RECORDING_COLUMNS)
          .single(),
      );
      return toRecording(row as RecordingRow);
    },

    async getRecording(bandId, recordingId) {
      if (!isUuid(recordingId)) return null;
      const row = check(
        await db.from("recordings").select(RECORDING_SELECT).eq("id", recordingId).maybeSingle(),
      ) as unknown as RecordingWithRelations | null;
      if (!row || row.song?.band_id !== bandId) return null;
      return toSummary(row);
    },

    async deleteRecording(recordingId) {
      if (!isUuid(recordingId)) return;
      // Comments and listens go with it (on delete cascade).
      check(await db.from("recordings").delete().eq("id", recordingId));
    },

    async listComments(recordingId) {
      if (!isUuid(recordingId)) return [];
      const rows = check(await db.from("comments").select(COMMENT_SELECT).eq("recording_id", recordingId));
      return (rows as unknown as CommentRow[]).map(toComment);
    },

    getComment,

    async addComment(input) {
      if (input.parent_id) {
        const parent = await getComment(input.parent_id);
        if (!parent || parent.recording_id !== input.recording_id) throw new StoreError("This comment doesn't exist anymore.");
        if (parent.parent_id) throw new StoreError("You can only reply to a comment, not to a reply.");
      }
      const { data, error } = await db
        .from("comments")
        .insert({ ...input, timestamp_seconds: input.parent_id ? null : input.timestamp_seconds })
        .select(COMMENT_SELECT)
        .single();
      // The parent was deleted in the meantime.
      if (error?.code === "23503") throw new StoreError("This comment doesn't exist anymore.");
      return toComment(check({ data, error }) as unknown as CommentRow);
    },

    async editComment(commentId, body) {
      if (!isUuid(commentId)) throw new StoreError("This comment doesn't exist anymore.");
      const row = check(
        await db
          .from("comments")
          .update({ body, edited_at: new Date().toISOString() })
          .eq("id", commentId)
          .select(COMMENT_SELECT)
          .maybeSingle(),
      );
      if (!row) throw new StoreError("This comment doesn't exist anymore.");
      return toComment(row as unknown as CommentRow);
    },

    async deleteComment(commentId) {
      if (!isUuid(commentId)) return;
      // Replies go with it (on delete cascade).
      check(await db.from("comments").delete().eq("id", commentId));
    },

    async listenedRecordingIds(personId) {
      if (!isUuid(personId)) return new Set();
      const rows = check(
        await db.from("listens").select("recording_id").eq("person_id", personId).not("completed_at", "is", null),
      );
      return new Set((rows ?? []).map((r) => r.recording_id as string));
    },

    async markListened(recordingId, personId, heardSeconds) {
      const now = new Date().toISOString();
      check(
        await db.from("listens").upsert({
          recording_id: recordingId,
          person_id: personId,
          heard_seconds: Math.max(0, heardSeconds),
          completed_at: now,
          last_listened_at: now,
        }),
      );
    },
  };
}
