import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">Better Sheds</p>
        <h1 className="text-4xl font-bold leading-tight">Hear what you played. Fix it next time.</h1>
        <p className="text-lg text-zinc-400">
          Drop in the phone recording from tonight&apos;s rehearsal, file it under the song, and let the band
          leave notes on the exact moments that need work, once they&apos;ve listened.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/demo" className="rounded-xl bg-orange-500 px-5 py-3 text-center font-semibold text-zinc-950">
          Try the player
        </Link>
      </div>
      <p className="text-sm text-zinc-500">Songs and uploads are coming next — see docs/PRD.md.</p>
    </main>
  );
}
