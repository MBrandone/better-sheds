import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { getBand } from "@/lib/band";
import { SongFolder, type SongFolderData } from "./SongFolder";

export default function BandPage({ params }: PageProps<"/[band]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-12">
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading songs…</p>}>
        <Songs params={params} />
      </Suspense>
    </main>
  );
}

async function Songs({ params }: { params: PageProps<"/[band]">["params"] }) {
  await connection();
  const { band: slug } = await params;
  const band = await getBand(slug);
  if (!band) notFound();

  const songs: SongFolderData[] = (await store.listSongs(band.id))
    .sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }))
    .map((song) => ({
      id: song.id,
      title: song.title,
      recordings: song.recordings
        .sort((a, b) => b.recorded_on.localeCompare(a.recorded_on) || b.created_at.localeCompare(a.created_at))
        .map((r) => ({
          id: r.id,
          recordedOn: r.recorded_on,
          durationSeconds: r.duration_seconds,
          uploaderName: r.uploader_name,
        })),
    }));

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">Better Sheds</p>
        <h1 className="text-3xl font-bold">{band.name}</h1>
        <p className="text-sm text-zinc-400">Open a song to listen to its rehearsal recordings or add a new one.</p>
      </header>
      <ul className="flex flex-col gap-2">
        {songs.map((song) => (
          <li key={song.id}>
            <SongFolder bandSlug={band.slug} song={song} />
          </li>
        ))}
      </ul>
    </>
  );
}
