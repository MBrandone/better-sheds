import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getBand, getBandMembers, getCurrentPerson } from "@/lib/band";
import { chooseIdentity, forgetIdentity } from "./actions";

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
        <span>
          You&apos;re <span className="font-semibold text-zinc-200">{person.name}</span>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/95 px-6" role="dialog" aria-modal="true" aria-labelledby="who-are-you">
      <form action={chooseIdentity.bind(null, band.slug)} className="flex w-full max-w-sm flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">{band.name}</p>
          <h1 id="who-are-you" className="text-3xl font-bold">
            Who are you?
          </h1>
          <p className="text-sm text-zinc-400">We&apos;ll remember it on this device.</p>
        </div>
        <div className="flex flex-col gap-2">
          {members.map((m) => (
            <button
              key={m.id}
              type="submit"
              name="personId"
              value={m.id}
              className="rounded-xl border border-zinc-700 px-4 py-3 text-left text-lg font-semibold hover:border-orange-500 focus:border-orange-500 focus:outline-none"
            >
              {m.name}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
