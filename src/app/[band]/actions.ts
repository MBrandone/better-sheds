"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { store, StoreError } from "@/lib/store";
import { isInstrument } from "@/lib/instruments";
import { getBand, getBandMembers, getCurrentPerson, PERSON_COOKIE_MAX_AGE, personCookieName } from "@/lib/band";
import type { Band, Comment, Person, Song } from "@/lib/types";

// There is no login (see docs/PRD.md, E1): anyone with the URL may call these.
// Each action still checks that what it touches belongs to the band in the URL.
// Uploads go through a Route Handler instead (songs/[songId]/recordings/route.ts).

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

/** Form fields: `personId` (an existing member) or `newName` (adds one), and optionally `instrument`. */
export async function chooseIdentity(bandSlug: string, formData: FormData) {
  const band = await requireBand(bandSlug);
  const newName = String(formData.get("newName") ?? "").trim();
  let person: Person | undefined;
  if (newName) {
    if (newName.length > 40) throw new Error("A name is at most 40 characters long");
    person = await store.addPerson(band.id, newName);
  } else {
    const personId = String(formData.get("personId") ?? "");
    person = (await getBandMembers(band.id)).find((p) => p.id === personId);
    if (!person) throw new Error("Unknown band member");
  }
  const instrument = formData.get("instrument");
  if (isInstrument(instrument)) await store.setInstrument(person.id, instrument);
  (await cookies()).set(personCookieName(band.slug), person.id, {
    path: `/${band.slug}`,
    maxAge: PERSON_COOKIE_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function forgetIdentity(bandSlug: string) {
  const band = await requireBand(bandSlug);
  (await cookies()).delete({ name: personCookieName(band.slug), path: `/${band.slug}` });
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
  if (result.ok) refresh();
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
  if (result.ok) refresh();
  return result;
}

export async function archiveSong(bandSlug: string, songId: string) {
  const band = await requireBand(bandSlug);
  await store.archiveSong(band.id, songId);
  redirect(`/${band.slug}`);
}

// ---------------------------------------------------------------------------
// Recordings
// ---------------------------------------------------------------------------

/** Only the person who uploaded a recording can delete it (B6). */
export async function deleteRecording(bandSlug: string, recordingId: string) {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  const recording = await store.getRecording(band.id, recordingId);
  if (!recording) redirect(`/${band.slug}`);
  if (!person || recording.uploaded_by !== person.id) throw new Error("Only the person who uploaded a recording can delete it");
  await store.deleteRecording(recording.id);
  redirect(`/${band.slug}/songs/${recording.song_id}`);
}

// ---------------------------------------------------------------------------
// Listening and comments
// ---------------------------------------------------------------------------

export async function markListened(bandSlug: string, recordingId: string, heardSeconds: number) {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  if (!person || !(await store.getRecording(band.id, recordingId))) return;
  await store.markListened(recordingId, person.id, heardSeconds);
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

  return attempt(async () => ({
    comment: await store.addComment({
      recording_id: recordingId,
      author_id: person.id,
      parent_id: input.parent_id,
      body: body.body,
      timestamp_seconds: timestamp,
    }),
  }));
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
  return { ok: true };
}
