import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { getBand, getCurrentPerson } from "@/lib/band";
import { byNewest, RecordingRow } from "../../RecordingRow";
import { SongHeader } from "./SongHeader";
import { UploadButton } from "../../UploadButton";
import { songOptions } from "../../songOptions";

export default function SongPage({ params }: PageProps<"/[band]/songs/[songId]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-12">
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading song…</p>}>
        <Song params={params} />
      </Suspense>
    </main>
  );
}

async function Song({ params }: { params: PageProps<"/[band]/songs/[songId]">["params"] }) {
  await connection();
  const { band: slug, songId } = await params;
  const band = await getBand(slug);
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
      <Link href={`/${band.slug}`} className="w-fit text-sm text-zinc-400 hover:text-zinc-200">
        ← {band.name}
      </Link>
      <SongHeader bandSlug={band.slug} song={{ id: song.id, title: song.title, notes: song.notes }} />

      <UploadButton
        bandSlug={band.slug}
        songs={songOptions(songs)}
        songId={song.id}
        label="＋ Upload a recording"
        className="flex min-h-11 items-center justify-center rounded-xl bg-orange-500 px-4 font-semibold text-zinc-950"
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
          Versions{recordings.length > 0 && ` · ${recordings.length}`}
        </h2>
        {recordings.length === 0 ? (
          <p className="text-sm text-zinc-500">No recordings yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {recordings.map((r) => (
              <li key={r.id}>
                <RecordingRow bandSlug={band.slug} recording={r} listened={listened.has(r.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
