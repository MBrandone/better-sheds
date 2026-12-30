import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { BAND_SLUG, getBand, getBandMembers, getCurrentPerson } from "@/lib/band";
import { InstrumentIcon } from "@/components/InstrumentIcon";
import { chooseIdentity, forgetIdentity } from "./actions";
import { IdentityPicker } from "./IdentityPicker";
import { RefreshOnReturn } from "./RefreshOnReturn";

/**
 * Shows who's using the app on this device, above each page. On the first visit it asks
 * "Who are you?" over the page; the choice is then remembered (see docs/PRD.md, E2).
 */
export function Identity() {
  return (
    <Suspense fallback={<div className="h-12" />}>
      <CurrentPerson />
    </Suspense>
  );
}

async function CurrentPerson() {
  await connection();
  const band = await getBand(BAND_SLUG);
  if (!band) notFound();
  const person = await getCurrentPerson(band);

  if (person) {
    return (
      <div className="mx-auto flex h-12 w-full max-w-2xl items-center justify-end gap-2 px-4 text-sm text-night-400">
        <RefreshOnReturn />
        <span className="flex items-center gap-1.5">
          You&apos;re
          {person.instrument && <InstrumentIcon instrument={person.instrument} className="h-5 w-5 text-night-300" />}
          <span className="font-semibold text-night-200">{person.name}</span>
        </span>
        <form action={forgetIdentity.bind(null, band.slug)}>
          <button type="submit" className="rounded-md px-2 py-1 text-night-500 underline-offset-2 hover:text-night-200 hover:underline">
            Not you?
          </button>
        </form>
      </div>
    );
  }

  const members = await getBandMembers(band.id);
  return (
    // Fixed, so the body's safe-area padding doesn't apply: clear the Dynamic Island and home bar here.
    // my-auto rather than items-center, so a picker taller than the screen scrolls instead of losing its top.
    <div
      className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-night-950/95 px-6 pt-[calc(env(safe-area-inset-top)+3rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="who-are-you"
    >
      <div className="my-auto flex w-full justify-center">
        <IdentityPicker bandName={band.name} members={members} action={chooseIdentity.bind(null, band.slug)} />
      </div>
    </div>
  );
}
