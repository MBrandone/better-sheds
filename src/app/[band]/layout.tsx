import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getBand, getBandMembers, getCurrentPerson } from "@/lib/band";
import { InstrumentIcon } from "@/components/InstrumentIcon";
import { chooseIdentity, forgetIdentity } from "./actions";
import { IdentityPicker } from "./IdentityPicker";
import { RefreshButton } from "./RefreshButton";

export default function BandLayout({ children, params }: LayoutProps<"/[band]">) {
  return (
    <>
      <Suspense fallback={<div className="h-12" />}>
        <Identity params={params} />
      </Suspense>
      {children}
    </>
  );
}

/**
 * Shows who's using the app on this device. On the first visit it asks
 * "Who are you?" over the page; the choice is then remembered (see docs/PRD.md, E2).
 */
async function Identity({ params }: { params: LayoutProps<"/[band]">["params"] }) {
  await connection();
  const { band: slug } = await params;
  const band = await getBand(slug);
  if (!band) notFound();
  const person = await getCurrentPerson(band);

  if (person) {
    return (
      <div className="mx-auto flex h-12 w-full max-w-2xl items-center justify-end gap-2 px-4 text-sm text-zinc-400">
        <RefreshButton />
        <span className="flex-1" />
        <span className="flex items-center gap-1.5">
          You&apos;re
          {person.instrument && <InstrumentIcon instrument={person.instrument} className="h-5 w-5 text-zinc-300" />}
          <span className="font-semibold text-zinc-200">{person.name}</span>
        </span>
        <form action={forgetIdentity.bind(null, band.slug)}>
          <button type="submit" className="rounded-md px-2 py-1 text-zinc-500 underline-offset-2 hover:text-zinc-200 hover:underline">
            Not you?
          </button>
        </form>
      </div>
    );
  }

  const members = await getBandMembers(band.id);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/95 px-6 py-8" role="dialog" aria-modal="true" aria-labelledby="who-are-you">
      <IdentityPicker bandName={band.name} members={members} action={chooseIdentity.bind(null, band.slug)} />
    </div>
  );
}
