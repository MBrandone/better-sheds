import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { BAND_SLUG, getBand, getCurrentPerson } from "@/lib/band";
import { byNewest, RecordingRow } from "../../RecordingRow";
import { SongHeader } from "./SongHeader";
import { UploadButton } from "../../UploadButton";
import { Identity } from "../../Identity";

export default function SongPage({ params }: PageProps<"/songs/[songId]">) {
  return (
    <>
      <Identity />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-12">
        <Suspense fallback={<PageLoader label="Loading song…" />}>
          <Song params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Song({ params }: { params: PageProps<"/songs/[songId]">["params"] }) {
  await connection();
  const { songId } = await params;
  const band = await getBand(BAND_SLUG);
  const song = band && (await store.getSong(band.id, songId));
  if (!band || !song || song.archived) notFound();

  const person = await getCurrentPerson(band);
  const [songs, listened] = await Promise.all([
    store.listSongs(band.id),
    person ? store.listenedRecordingIds(person.id) : new Set<string>(),
  ]);
  const recordings = (songs.find((s) => s.id === song.id)?.recordings ?? []).sort(byNewest);

  return (
    <>
      <Link href="/" className="w-fit text-sm text-night-400 hover:text-night-200">
        ← All songs
      </Link>
      <SongHeader bandSlug={band.slug} song={{ id: song.id, title: song.title, notes: song.notes }} />

      <UploadButton
        bandSlug={band.slug}
        song={{ id: song.id, title: song.title }}
        label="＋ Upload a recording"
        className="flex min-h-11 items-center justify-center rounded-xl bg-brand-gradient px-4 font-semibold text-white"
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-night-400">
          Recordings{recordings.length > 0 && ` · ${recordings.length}`}
        </h2>
        {recordings.length === 0 ? (
          <p className="text-sm text-night-500">No recordings yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {recordings.map((r) => (
              <li key={r.id}>
                <RecordingRow recording={r} listened={listened.has(r.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
