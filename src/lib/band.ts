import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { readBand, readMembers } from "@/lib/reads";
import type { Band, Person } from "@/lib/types";

/** Who is using the app on this device, per band. There is no login: picking a name sets this cookie. */
export function personCookieName(bandSlug: string) {
  return `person-${bandSlug}`;
}

/** The band the app is for. Its pages are at the root URL: `/`, `/songs/<id>`, `/recordings/<id>`. */
export const BAND_SLUG = "final-girl";

/** 400 days is the longest browsers keep a cookie. It is renewed whenever the name is picked again. */
export const PERSON_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

export const getBand = cache((slug: string): Promise<Band | null> => readBand(slug));

export const getBandMembers = cache((bandId: string): Promise<Person[]> => readMembers(bandId));

/** The band member picked on this device, or null if none (or the cookie is stale). */
export const getCurrentPerson = cache(async (band: Band): Promise<Person | null> => {
  const personId = (await cookies()).get(personCookieName(band.slug))?.value;
  if (!personId) return null;
  return (await getBandMembers(band.id)).find((p) => p.id === personId) ?? null;
});
