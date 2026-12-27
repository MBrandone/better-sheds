"use server";

import { cookies } from "next/headers";
import { store } from "@/lib/store";
import { isInstrument } from "@/lib/instruments";
import { getBand, getBandMembers, getCurrentPerson, PERSON_COOKIE_MAX_AGE, personCookieName } from "@/lib/band";
import type { Band, Comment } from "@/lib/types";

// There is no login (see docs/PRD.md, E1): anyone with the URL may call these.
// Each action still checks that what it touches belongs to the band in the URL.
// Uploads go through a Route Handler instead (songs/[songId]/recordings/route.ts).

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

async function requireBand(bandSlug: string): Promise<Band> {
  const band = await getBand(bandSlug);
  if (!band) throw new Error("Unknown band");
  return band;
}

// ---------------------------------------------------------------------------
// "Who are you?"
// ---------------------------------------------------------------------------

export async function chooseIdentity(bandSlug: string, formData: FormData) {
  const band = await requireBand(bandSlug);
  const personId = String(formData.get("personId") ?? "");
  if (!(await getBandMembers(band.id)).some((p) => p.id === personId)) throw new Error("Unknown band member");
  const instrument = formData.get("instrument");
  if (isInstrument(instrument)) await store.setInstrument(personId, instrument);
  (await cookies()).set(personCookieName(band.slug), personId, {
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
// Listening and comments
// ---------------------------------------------------------------------------

export async function markListened(bandSlug: string, recordingId: string, heardSeconds: number) {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  if (!person || !(await store.getRecording(band.id, recordingId))) return;
  await store.markListened(recordingId, person.id, heardSeconds);
}

export async function addComment(
  bandSlug: string,
  recordingId: string,
  input: { body: string; timestamp_seconds: number | null },
): Promise<Result<{ comment: Comment }>> {
  const band = await requireBand(bandSlug);
  const person = await getCurrentPerson(band);
  if (!person) return { ok: false, error: "Pick your name first." };
  if (!(await store.getRecording(band.id, recordingId))) return { ok: false, error: "This recording doesn't exist anymore." };

  const body = input.body.trim();
  if (!body || body.length > 4000) return { ok: false, error: "A comment is 1 to 4000 characters long." };
  const timestamp = input.timestamp_seconds;
  if (timestamp != null && !(Number.isFinite(timestamp) && timestamp >= 0)) return { ok: false, error: "Invalid moment." };

  const comment = await store.addComment({ recording_id: recordingId, author_id: person.id, body, timestamp_seconds: timestamp });
  return { ok: true, comment };
}
