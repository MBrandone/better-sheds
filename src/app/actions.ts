"use server";

import { cookies } from "next/headers";
import { revalidateTag, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { store, StoreError } from "@/lib/store";
import { audioTypeFor, extensionFor, MAX_UPLOAD_BYTES, TOO_BIG_MESSAGE } from "@/lib/audio";
import { audioStorage, recordingPath, type UploadTarget } from "@/lib/storage";
import { TAGS } from "@/lib/reads";
import { getBand, getBandMembers, getCurrentPerson, PERSON_COOKIE_MAX_AGE, personCookieName } from "@/lib/band";
import type { Band, Comment, Person, Song } from "@/lib/types";

// There is no login (see docs/PRD.md, E1): anyone with the URL may call these.
// Each action still checks that what it touches belongs to the band in the URL.
// Each write also expires the cached reads it changes (see lib/reads.ts).

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function requireBand(bandSlug: string): Promise<Band> {
  const band = await getBand(bandSlug);
  if (!band) throw new Error("Unknown band");
  return band;
}

/** Turns a StoreError into a message for the user; anything else is a bug and is rethrown. */
async function attempt<T extends object>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await work()) };
  } catch (err) {
    if (err instanceof StoreError) return { ok: false, error: err.message };
    throw err;
  }
}

// ---------------------------------------------------------------------------
// "Who are you?"
// ---------------------------------------------------------------------------

/** Form fields: `personId` (an existing member) or `newName` (adds one). */
export async function chooseIdentity(bandSlug: string, formData: FormData) {
  const band = await requireBand(bandSlug);
  const newName = String(formData.get("newName") ?? "").trim();
  let person: Person | undefined;
  if (newName) {
    if (newName.length > 40) throw new Error("A name is at most 40 characters long");
    person = await store.addPerson(band.id, newName);
    updateTag(TAGS.members);
  } else {
    const personId = String(formData.get("personId") ?? "");
    person = (await getBandMembers(band.id)).find((p) => p.id === personId);
    if (!person) throw new Error("Unknown band member");
  }
  const cookieOptions = {
    maxAge: PERSON_COOKIE_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  } as const;
  const jar = await cookies();
  // Path "/": the band's pages are at the root URL. Drop the one older versions set on `/<slug>`.
  jar.delete({ name: personCookieName(band.slug), path: `/${band.slug}` });
  jar.set(personCookieName(band.slug), person.id, { ...cookieOptions, path: "/" });
}

// ---------------------------------------------------------------------------
// Songs
// ---------------------------------------------------------------------------

function readSong(input: { title: string; notes?: string | null }): Result<{ title: string; notes: string | null }> {
  const title = input.title.trim();
  const notes = input.notes?.trim() || null;
  if (!title || title.length > 120) return { ok: false, error: "A song title is 1 to 120 characters long." };
  if (notes && notes.length > 2000) return { ok: false, error: "Notes are at most 2000 characters long." };
  return { ok: true, title, notes };
}

export async function createSong(bandSlug: string, input: { title: string; notes?: string | null }): Promise<Result<{ song: Song }>> {
  const band = await requireBand(bandSlug);
  const song = readSong(input);
  if (!song.ok) return song;
  const result = await attempt(async () => ({ song: await store.addSong(band.id, song) }));
  if (result.ok) updateTag(TAGS.songs);
  return result;
}

export async function updateSong(
  bandSlug: string,
  songId: string,
  input: { title: string; notes?: string | null },
): Promise<Result<{ song: Song }>> {
  const band = await requireBand(bandSlug);
  const song = readSong(input);
  if (!song.ok) return song;
  const result = await attempt(async () => ({ song: await store.updateSong(band.id, songId, song) }));
  if (result.ok) updateTag(TAGS.songs);
  return result;
}

export async function archiveSong(bandSlug: string, songId: string) {
  const band = await requireBand(bandSlug);
  await store.archiveSong(band.id, songId);
  updateTag(TAGS.songs);
  redirect("/");
}

// ---------------------------------------------------------------------------
// Recordings
// ---------------------------------------------------------------------------

// Uploading takes three steps, so the file goes straight from the phone to
// storage, with progress, instead of through our server (B1–B3):
// 1. startUpload checks the song and the file and returns where to send it,
// 2. the browser PUTs the file there,
// 3. finishUpload checks the file arrived and files the recording under the song.

export type UploadTicket = { path: string; upload: UploadTarget };

export async function startUpload(
  bandSlug: string,
  songId: string,
  file: { name: string; type: string; size: number },
): Promise<Result<{ ticket: UploadTicket }>> {
  const band = await requireBand(bandSlug);
  const song = await store.getSong(band.id, songId);
  if (!song || song.archived) return { ok: false, error: "This song doesn't exist anymore." };
  const contentType = audioTypeFor(file.name, file.type);
  const ext = contentType && extensionFor(contentType);
  if (!contentType || !ext) {
    return { ok: false, error: "This file type isn't supported. Use .m4a, .mp3, .wav, .aac, .ogg, .amr or .3gp." };
  }
  if (!(file.size > 0)) return { ok: false, error: "This file is empty." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: TOO_BIG_MESSAGE };

  const path = recordingPath(song.id, crypto.randomUUID(), ext);
  return { ok: true, ticket: { path, upload: await audioStorage.createUpload(path, contentType) } };
}

export async function finishUpload(
  bandSlug: string,
  input: { path: string; recordedOn: string; label: string | null; durationSeconds: number | null },
): Promise<Result<{ recordingId: string }>> {
  const band = await requireBand(bandSlug);
  // Only a path startUpload could have issued: <songId>/<recordingId>.<ext>
  const [, songId, recordingId] = /^([^/]+)\/([0-9a-f-]{36})\.[a-z0-9]+$/.exec(input.path) ?? [];
  const song = songId ? await store.getSong(band.id, songId) : null;
  if (!song || song.archived) return { ok: false, error: "This song doesn't exist anymore." };
  // A retry after the first attempt's answer got lost.
  if (await store.getRecording(band.id, recordingId)) return { ok: true, recordingId };

  const { recordedOn, durationSeconds } = input;
  const label = input.label?.trim() || null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(recordedOn) || Number.isNaN(Date.parse(recordedOn))) {
    return { ok: false, error: "Pick the date of the rehearsal." };
  }
  if (label && label.length > 80) return { ok: false, error: "A label is at most 80 characters long." };

  const size = await audioStorage.sizeOf(input.path);
  if (!size) return { ok: false, error: "The file didn't arrive. Try again." };

  const person = await getCurrentPerson(band);
  await store.addRecording({
    id: recordingId,
    song_id: song.id,
    uploaded_by: person?.id ?? null,
    recorded_on: recordedOn,
    label,
    storage_path: input.path,
    content_type: audioTypeFor(input.path, "")!,
    size_bytes: size,
    duration_seconds: durationSeconds != null && Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : null,
  });
  updateTag(TAGS.songs);
  return { ok: true, recordingId };
}

/** Only the person who uploaded a recording can delete it (B6). */
export async function deleteRecording(bandSlug: string, recordingId: string) {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  const recording = await store.getRecording(band.id, recordingId);
  if (!recording) redirect("/");
  if (!person || recording.uploaded_by !== person.id) throw new Error("Only the person who uploaded a recording can delete it");
  await store.deleteRecording(recording.id);
  updateTag(TAGS.songs);
  await audioStorage.remove(recording.storage_path);
  redirect(`/songs/${recording.song_id}`);
}

// ---------------------------------------------------------------------------
// Listening and comments
// ---------------------------------------------------------------------------

export async function markListened(bandSlug: string, recordingId: string, heardSeconds: number) {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  if (!person || !(await store.getRecording(band.id, recordingId))) return;
  await store.markListened(recordingId, person.id, heardSeconds);
  // So "To listen" is right when going back to the band's page.
  updateTag(TAGS.listens(person.id));
}

function readBody(body: string): Result<{ body: string }> {
  const trimmed = body.trim();
  if (!trimmed || trimmed.length > 4000) return { ok: false, error: "A comment is 1 to 4000 characters long." };
  return { ok: true, body: trimmed };
}

export async function addComment(
  bandSlug: string,
  recordingId: string,
  input: { body: string; timestamp_seconds: number | null; parent_id: string | null },
): Promise<Result<{ comment: Comment }>> {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  if (!person) return { ok: false, error: "Pick your name first." };
  if (!(await store.getRecording(band.id, recordingId))) return { ok: false, error: "This recording doesn't exist anymore." };

  const body = readBody(input.body);
  if (!body.ok) return body;
  const timestamp = input.timestamp_seconds;
  if (timestamp != null && !(Number.isFinite(timestamp) && timestamp >= 0)) return { ok: false, error: "Invalid moment." };

  const result = await attempt(async () => ({
    comment: await store.addComment({
      recording_id: recordingId,
      author_id: person.id,
      parent_id: input.parent_id,
      body: body.body,
      timestamp_seconds: timestamp,
    }),
  }));
  if (result.ok) commentCountsChanged();
  return result;
}

/**
 * Recordings show their number of comments. Refreshed in the background rather than
 * with updateTag, which would re-render the recording page before the comment shows.
 */
function commentCountsChanged() {
  revalidateTag(TAGS.songs, "max");
}

/** The comment, if it is on a recording of this band and written by the person using the app. */
async function ownComment(bandSlug: string, commentId: string): Promise<Result<{ comment: Comment }>> {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  const comment = await store.getComment(commentId);
  if (!comment || !(await store.getRecording(band.id, comment.recording_id))) {
    return { ok: false, error: "This comment doesn't exist anymore." };
  }
  if (!person || comment.author_id !== person.id) return { ok: false, error: "You can only change your own comments." };
  return { ok: true, comment };
}

export async function editComment(bandSlug: string, commentId: string, newBody: string): Promise<Result<{ comment: Comment }>> {
  const own = await ownComment(bandSlug, commentId);
  if (!own.ok) return own;
  const body = readBody(newBody);
  if (!body.ok) return body;
  return attempt(async () => ({ comment: await store.editComment(commentId, body.body) }));
}

export async function deleteComment(bandSlug: string, commentId: string): Promise<Result> {
  const own = await ownComment(bandSlug, commentId);
  if (!own.ok) return own;
  await store.deleteComment(commentId);
  commentCountsChanged();
  return { ok: true };
}
