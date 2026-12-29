import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { BAND_SLUG, getBand, getCurrentPerson } from "@/lib/band";
import { formatDate } from "@/lib/format";
import { deleteRecording } from "../../actions";
import { RecordingDiscussion } from "./RecordingDiscussion";
import { DeleteRecordingButton } from "./DeleteRecordingButton";
import { Identity } from "../../Identity";

type Params = PageProps<"/recordings/[recordingId]">["params"];

export default function RecordingPage({ params }: PageProps<"/recordings/[recordingId]">) {
  return (
    <>
      <Identity />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-12">
        <Suspense fallback={<PageLoader label="Loading recording…" />}>
          <Recording params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Recording({ params }: { params: Params }) {
  await connection();
  const { recordingId } = await params;
  const band = await getBand(BAND_SLUG);
  const recording = band && (await store.getRecording(band.id, recordingId));
  if (!band || !recording) notFound();

  const [person, comments] = await Promise.all([getCurrentPerson(band), store.listComments(recording.id)]);
  const isUploader = person != null && recording.uploaded_by === person.id;

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={`/songs/${recording.song_id}`} className="w-fit text-sm text-night-400 hover:text-night-200">
          ← All recordings
        </Link>
        <h1 className="text-2xl font-bold">{recording.song_title}</h1>
        <p className="text-sm text-night-400">
          Rehearsal of {formatDate(recording.recorded_on)}
          {recording.label && <> · {recording.label}</>}
          {recording.uploader_name && <> · uploaded by {recording.uploader_name}</>}
        </p>
      </header>

      <RecordingDiscussion
        bandSlug={band.slug}
        recordingId={recording.id}
        audioUrl={`/recordings/${recording.id}/audio`}
        title={recording.song_title}
        subtitle={`${band.name} · ${formatDate(recording.recorded_on)}`}
        currentPersonId={person?.id ?? null}
        initialComments={comments}
      />

      {isUploader && <DeleteRecordingButton action={deleteRecording.bind(null, band.slug, recording.id)} />}
    </>
  );
}
