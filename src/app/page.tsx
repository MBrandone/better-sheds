import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { BAND_SLUG, getBand, getCurrentPerson } from "@/lib/band";
import { formatDate } from "@/lib/format";
import { byNewest, RecordingRow } from "./RecordingRow";
import { NewSongForm } from "./NewSongForm";
import { UploadButton } from "./UploadButton";
import { songOptions } from "./songOptions";
import { Identity } from "./Identity";

/** The band's songs and what's left to listen to. */
export default function BandPage() {
  return (
    <>
      <Identity />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 pb-12">
        <Suspense fallback={<PageLoader label="Loading songs…" />}>
          <Home />
        </Suspense>
      </main>
    </>
  );
}

async function Home() {
  await connection();
  const band = await getBand(BAND_SLUG);
  if (!band) notFound();

  const [person, songs] = await Promise.all([getCurrentPerson(band), store.listSongs(band.id)]);
  const listened = person ? await store.listenedRecordingIds(person.id) : new Set<string>();
  const uploadSongs = songOptions(songs);
  const toListen = songs.flatMap((s) => s.recordings).filter((r) => !listened.has(r.id)).sort(byNewest);
  songs.sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }));

  return (
    <>
      <header className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-light">Better Sheds</p>
          <h1 className="text-3xl font-bold">{band.name}</h1>
        </div>
        <UploadButton
          bandSlug={band.slug}
          songs={uploadSongs}
          label="＋ Upload"
          className="flex min-h-11 items-center rounded-xl bg-brand-gradient px-4 font-semibold text-white"
        />
      </header>

      {person && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-night-400">
            To listen{toListen.length > 0 && <span className="text-brand-light"> · {toListen.length}</span>}
          </h2>
          {toListen.length === 0 ? (
            <p className="text-sm text-night-500">You&apos;re all caught up.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {toListen.map((r) => (
                <li key={r.id}>
                  <RecordingRow recording={r} listened={false} showSong />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-night-400">Songs</h2>
        <ul className="flex flex-col gap-2">
          {songs.map((song) => {
            const latest = song.recordings.toSorted(byNewest)[0];
            const count = song.recordings.length;
            return (
              <li key={song.id}>
                <Link
                  href={`/songs/${song.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl bg-night-900 px-4 py-3 hover:bg-night-800"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{song.title}</span>
                    {song.notes && <span className="truncate text-xs text-night-500">{song.notes}</span>}
                  </span>
                  <span className="shrink-0 text-right text-xs text-night-500">
                    {count === 0 ? "No recordings" : count === 1 ? "1 recording" : `${count} recordings`}
                    {latest && (
                      <>
                        <br />
                        latest {formatDate(latest.recorded_on)}
                      </>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <NewSongForm bandSlug={band.slug} />
      </section>
    </>
  );
}
