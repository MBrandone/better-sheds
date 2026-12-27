import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { getBand, getCurrentPerson } from "@/lib/band";
import { formatDate } from "@/lib/format";
import { RecordingDiscussion } from "./RecordingDiscussion";

type Params = PageProps<"/[band]/recordings/[recordingId]">["params"];

export default function RecordingPage({ params }: PageProps<"/[band]/recordings/[recordingId]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-12">
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading recording…</p>}>
        <Recording params={params} />
      </Suspense>
    </main>
  );
}

async function Recording({ params }: { params: Params }) {
  await connection();
  const { band: slug, recordingId } = await params;
  const band = await getBand(slug);
  const recording = band && (await store.getRecording(band.id, recordingId));
  if (!band || !recording) notFound();

  const person = await getCurrentPerson(band);
  const [comments, alreadyListened] = await Promise.all([
    store.listComments(recording.id),
    person ? store.hasListened(recording.id, person.id) : false,
  ]);

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={`/${band.slug}`} className="w-fit text-sm text-zinc-400 hover:text-zinc-200">
          ← {band.name}
        </Link>
        <h1 className="text-2xl font-bold">{recording.song_title}</h1>
        <p className="text-sm text-zinc-400">
          Rehearsal of {formatDate(recording.recorded_on)}
          {recording.uploader_name && <> · uploaded by {recording.uploader_name}</>}
        </p>
      </header>

      <RecordingDiscussion
        bandSlug={band.slug}
        recordingId={recording.id}
        audioUrl={`/${band.slug}/recordings/${recording.id}/audio`}
        initialComments={comments}
        alreadyListened={alreadyListened}
      />
    </>
  );
}
