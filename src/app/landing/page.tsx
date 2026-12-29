import Link from "next/link";

export default function Landing() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-light">Better Sheds</p>
        <h1 className="text-4xl font-bold leading-tight">Hear what you played. Fix it next time.</h1>
        <p className="text-lg text-night-400">
          Drop in the phone recording from tonight&apos;s rehearsal, file it under the song, and let the band
          leave notes on the exact moments that need work.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="rounded-xl bg-brand-gradient px-5 py-3 text-center font-semibold text-white">
          Open the app
        </Link>
      </div>
    </main>
  );
}
